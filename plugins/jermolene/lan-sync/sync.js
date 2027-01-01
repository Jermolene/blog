/*\
title: $:/plugins/jermolene/lan-sync/sync.js
type: application/javascript
module-type: library

Keeps the tiddlers of several wikis in step over the LAN transport (lan.js).

One wiki hosts and the others join it; the host relays, so everyone sees every change. Each wiki holds a full copy and
saves it however it likes.

Live changes. Every synced tiddler has a stamp: a Lamport counter and the id of the wiki that made the change. A local
change takes the next counter and is sent as an "op" carrying the whole tiddler (or nothing, for a deletion). An op is
applied only if its stamp is later than the one held, so wikis that change the same tiddler at the same moment all end
up with the same one. Changes are spotted by hashing the tiddler, which is also how an op just applied is told apart
from an edit made here.

Joining. The guest sends a manifest (hash and modified date of each synced tiddler, plus its tombstones). Where the two
copies differ the later modified date wins. The host sends what the guest lacks and asks for what it lacks itself. A
tiddler that only one side has is copied across, unless the other side holds a tombstone newer than the tiddler, in
which case it is deleted. Tombstones are kept in $:/config/lan-sync/tombstones so that deletions made between sessions
are honoured.

Wire format. lan.js delivers JSON objects. Ours are envelopes: {m: message}, or {k: [id, index, count], d: text} for a
message cut into pieces, or {a: n} acknowledging n envelopes. At most WINDOW envelopes are in flight to a peer at once,
which keeps large wikis from overflowing the data channel's buffer.
\*/
"use strict";

const LAN = require("$:/plugins/jermolene/lan-sync/lan.js");

const STATUS = "$:/temp/lan-sync/status",
	PEERS = "$:/temp/lan-sync/peers/",
	FILTER = "$:/config/lan-sync/filter",
	AUTOSAVE = "$:/config/lan-sync/autosave",
	TOMBSTONES = "$:/config/lan-sync/tombstones",
	DEFAULT_FILTER = "[!is[system]!has[draft.of]]",
	CHUNK = 12000, WINDOW = 48, ACK_EVERY = 8,
	TOMBSTONE_LIFE = 180 * 24 * 60 * 60 * 1000;

// cyrb53: a quick 53-bit string hash
function hashString(str) {
	let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
	for(let i = 0; i < str.length; i++) {
		const ch = str.charCodeAt(i);
		h1 = Math.imul(h1 ^ ch,2654435761);
		h2 = Math.imul(h2 ^ ch,1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16),2246822507) ^ Math.imul(h2 ^ (h2 >>> 13),3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16),2246822507) ^ Math.imul(h1 ^ (h1 >>> 13),3266489909);
	return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function hashTiddler(tiddler) {
	const fields = tiddler.getFieldStrings();
	let s = "";
	Object.keys(fields).sort().forEach(name => {
		s += name + "\u0001" + fields[name] + "\u0002";
	});
	return hashString(s);
}

const modifiedOf = tiddler => (tiddler && tiddler.fields.modified instanceof Date && tiddler.fields.modified.getTime()) || 0;

// Never accepted from, or sent to, another wiki, whatever the filter says
const isCode = fields => !!(fields["plugin-type"] || fields["module-type"] || fields.type === "application/javascript");

const later = (c1,p1,c2,p2) => c1 > c2 || (c1 === c2 && p1 > p2);

function LanSync(wiki) {
	this.wiki = wiki;
	this.ok = LAN.ok;
	this.transport = LAN.game({id: "TW", name: "TiddlyWiki", channel: "tiddlywiki", store: "tw-lan-sync"});
	// A fresh id for each page load, so that two tabs on one origin are two people
	this.pid = "p" + Math.random().toString(36).slice(2,10);
	this.role = null;
	this.host = null;
	this.guest = null;
	this.links = new Map(); // The other end's id (or "host") -> link
	this.roster = new Map(); // Host only: id -> {name, editing, away}
	this.state = null; // During a session: title -> {h: hash or null if deleted, c: counter, p: id}
	this.clock = 0;
	this.joinClock = 0;
	this.filter = DEFAULT_FILTER;
	this.scratch = new $tw.Wiki();
	this.drafts = new Map(); // Draft title -> the title being edited
	this.tombstones = null;
	this.status = {};
	this.video = null;
	wiki.each((tiddler,title) => {
		if(tiddler.fields["draft.of"]) {
			this.drafts.set(title,tiddler.fields["draft.of"]);
		}
	});
	wiki.addEventListener("change",changes => this.onChange(changes));
}

/* ---------------- Status for the user interface ---------------- */

LanSync.prototype.setStatus = function(fields) {
	Object.assign(this.status,fields);
	this.wiki.addTiddler(new $tw.Tiddler({title: STATUS},this.status,{title: STATUS}));
};

LanSync.prototype.say = function(text,isError) {
	this.setStatus({text: text || "", error: isError ? "yes" : ""});
};

LanSync.prototype.userName = function() {
	return (this.wiki.getTiddlerText("$:/status/UserName") || "").trim().slice(0,40) || "Anonymous";
};

LanSync.prototype.writePeers = function(peers) {
	const wanted = new Set();
	peers.forEach(peer => {
		if(peer.id === this.pid) {
			return;
		}
		const title = PEERS + peer.id;
		wanted.add(title);
		this.wiki.addTiddler(new $tw.Tiddler({
			title: title,
			name: peer.name,
			editing: $tw.utils.stringifyList(peer.editing || []),
			away: peer.away ? "yes" : "",
			host: peer.host ? "yes" : ""
		}));
	});
	this.wiki.filterTiddlers("[prefix[" + PEERS + "]]").forEach(title => {
		if(!wanted.has(title)) {
			this.wiki.deleteTiddler(title);
		}
	});
	this.setStatus({count: String(wanted.size)});
};

/* ---------------- Which tiddlers are synced ---------------- */

// The filter is run on each tiddler by itself, so it can test titles and fields but not other tiddlers
LanSync.prototype.inFilter = function(tiddler) {
	const title = tiddler.fields.title;
	if(isCode(tiddler.fields) || title === STATUS || title === TOMBSTONES || title.startsWith(PEERS)) {
		return false;
	}
	let result = false;
	this.scratch.addTiddler(tiddler);
	try {
		result = this.scratch.filterTiddlers(this.filter,null,this.scratch.makeTiddlerIterator([title])).indexOf(title) !== -1;
	} catch(e) {}
	this.scratch.deleteTiddler(title);
	return result;
};

LanSync.prototype.buildState = function() {
	this.state = new Map();
	this.wiki.each((tiddler,title) => {
		if(this.inFilter(tiddler)) {
			this.state.set(title,{h: hashTiddler(tiddler), c: 0, p: ""});
		}
	});
};

/* ---------------- Tombstones ---------------- */

LanSync.prototype.getTombstones = function() {
	if(!this.tombstones) {
		this.tombstones = {};
		const stored = this.wiki.getTiddlerDataCached(TOMBSTONES,{}),
			cutoff = Date.now() - TOMBSTONE_LIFE;
		Object.keys(stored).forEach(title => {
			if(typeof stored[title] === "number" && stored[title] > cutoff) {
				this.tombstones[title] = stored[title];
			}
		});
	}
	return this.tombstones;
};

LanSync.prototype.setTombstone = function(title,when) {
	const tombstones = this.getTombstones();
	if(when ? tombstones[title] === when : !(title in tombstones)) {
		return;
	}
	if(when) {
		tombstones[title] = when;
	} else {
		delete tombstones[title];
	}
	if(!this.tombstoneTimer) {
		this.tombstoneTimer = setTimeout(() => {
			this.tombstoneTimer = null;
			this.wiki.addTiddler(new $tw.Tiddler({title: TOMBSTONES, type: "application/json", text: JSON.stringify(this.tombstones,null,1)}));
		},500);
	}
};

/* ---------------- Local changes ---------------- */

LanSync.prototype.onChange = function(changes) {
	let draftsChanged = false;
	Object.keys(changes).forEach(title => {
		const tiddler = this.wiki.tiddlerExists(title) ? this.wiki.getTiddler(title) : null,
			wasDraft = this.drafts.has(title),
			draftOf = tiddler && tiddler.fields["draft.of"];
		if(draftOf ? this.drafts.get(title) !== draftOf : wasDraft) {
			draftsChanged = true;
			if(draftOf) {
				this.drafts.set(title,draftOf);
			} else {
				this.drafts.delete(title);
			}
		}
		if(!this.state) {
			// Between sessions the only thing to keep track of is deletions
			if(tiddler) {
				this.setTombstone(title,null);
			} else if(!wasDraft && this.inFilter(new $tw.Tiddler({title: title}))) {
				this.setTombstone(title,Date.now());
			}
			return;
		}
		const held = this.state.get(title);
		if(!tiddler) {
			if(held && held.h !== null) {
				this.state.set(title,{h: null, c: ++this.clock, p: this.pid});
				this.setTombstone(title,Date.now());
				this.sendOp(title,null);
			}
		} else if(this.inFilter(tiddler)) {
			const h = hashTiddler(tiddler);
			if(!held || held.h !== h) {
				this.state.set(title,{h: h, c: ++this.clock, p: this.pid});
				this.setTombstone(title,null);
				this.sendOp(title,tiddler);
			}
		} else if(held) {
			// It has left the filter: it stops being synced, but the others keep their copies
			this.state.delete(title);
		}
	});
	if(draftsChanged && this.role) {
		this.sendPresence();
	}
};

LanSync.prototype.opFor = function(title,tiddler) {
	const held = this.state.get(title);
	return {t: "op", title: title, f: tiddler ? tiddler.getFieldStrings() : null, c: held.c, p: held.p};
};

LanSync.prototype.sendOp = function(title,tiddler) {
	const op = this.opFor(title,tiddler);
	this.links.forEach(link => this.send(link,op));
};

/* ---------------- Changes from the other wikis ---------------- */

// Returns true if the op changed this wiki
LanSync.prototype.applyOp = function(op,force) {
	if(typeof op.title !== "string" || !op.title || !this.state) {
		return false;
	}
	this.clock = Math.max(this.clock,op.c | 0);
	const title = op.title,
		held = this.state.get(title) || {h: null, c: 0, p: ""},
		exists = this.wiki.tiddlerExists(title);
	// A forced op is the host bringing a joining wiki up to date: it applies unless the tiddler has changed here since joining
	if(force ? held.c > this.joinClock : !later(op.c | 0,String(op.p),held.c,held.p)) {
		return false;
	}
	if(op.f) {
		if(typeof op.f !== "object" || isCode(op.f)) {
			return false;
		}
		const tiddler = new $tw.Tiddler(op.f,{title: title});
		if(!this.inFilter(tiddler)) {
			return false;
		}
		this.state.set(title,{h: hashTiddler(tiddler), c: op.c | 0, p: String(op.p)});
		this.wiki.addTiddler(tiddler);
		this.setTombstone(title,null);
	} else {
		// Only tiddlers that are being synced can be deleted from afar
		if(exists && !this.state.has(title)) {
			return false;
		}
		this.state.set(title,{h: null, c: op.c | 0, p: String(op.p)});
		if(exists) {
			this.wiki.deleteTiddler(title);
		}
		this.setTombstone(title,Date.now());
	}
	this.scheduleAutosave();
	return true;
};

LanSync.prototype.scheduleAutosave = function() {
	clearTimeout(this.autosaveTimer);
	this.autosaveTimer = setTimeout(() => {
		if(this.wiki.getTiddlerText(AUTOSAVE,"yes").trim() === "yes" && $tw.rootWidget) {
			$tw.rootWidget.dispatchEvent({type: "tm-auto-save-wiki"});
		}
	},2000);
};

/* ---------------- Envelopes ---------------- */

LanSync.prototype.openLink = function(id,raw) {
	const link = {id: id, raw: raw, out: [], inflight: 0, received: 0, parts: null, next: 0};
	this.links.set(id,link);
	return link;
};

LanSync.prototype.send = function(link,message) {
	const text = JSON.stringify(message);
	if(text.length <= CHUNK) {
		link.out.push('{"m":' + text + "}");
	} else {
		const count = Math.ceil(text.length / CHUNK),
			id = ++link.next;
		for(let i = 0; i < count; i++) {
			link.out.push(JSON.stringify({k: [id,i,count], d: text.slice(i * CHUNK,(i + 1) * CHUNK)}));
		}
	}
	this.pump(link);
};

LanSync.prototype.pump = function(link) {
	while(link.out.length && link.inflight < WINDOW) {
		link.inflight++;
		link.raw(link.out.shift());
	}
};

LanSync.prototype.receive = function(link,envelope) {
	if(!link || !envelope) {
		return;
	}
	if(envelope.a) {
		link.inflight = Math.max(0,link.inflight - envelope.a);
		this.pump(link);
		return;
	}
	if(++link.received % ACK_EVERY === 0) {
		link.raw('{"a":' + ACK_EVERY + "}");
	}
	let message = envelope.m;
	if(envelope.k) {
		const [id,index,count] = envelope.k;
		if(index === 0) {
			link.parts = {id: id, pieces: []};
		}
		if(!link.parts || link.parts.id !== id || link.parts.pieces.length !== index) {
			link.parts = null;
			return;
		}
		link.parts.pieces.push(envelope.d);
		if(index < count - 1) {
			return;
		}
		try {
			message = JSON.parse(link.parts.pieces.join(""));
		} catch(e) {
			message = null;
		}
		link.parts = null;
	}
	if(message && typeof message === "object") {
		this.handle(link,message);
	}
};

/* ---------------- Messages ---------------- */

LanSync.prototype.handle = function(link,message) {
	const isHost = this.role === "host";
	switch(message.t) {
		case "op":
			this.applyOp(message,!isHost && message.force);
			if(isHost) {
				// Everyone else judges it by its stamp too, so it is passed on whether or not it won here
				const relay = {t: "op", title: message.title, f: message.f, c: message.c, p: message.p};
				this.links.forEach(other => {
					if(other !== link) {
						this.send(other,relay);
					}
				});
			}
			break;
		case "welcome":
			if(!isHost) {
				this.onWelcome(link,message);
			}
			break;
		case "manifest":
			if(isHost) {
				this.reconcile(link,message);
			}
			break;
		case "want":
			if(!isHost) {
				this.onWant(link,message);
			}
			break;
		case "presence":
			if(isHost && this.roster.has(link.id)) {
				const entry = this.roster.get(link.id);
				entry.name = String(message.name || entry.name).slice(0,40);
				entry.editing = Array.isArray(message.editing) ? message.editing.map(String) : [];
				this.pushRoster();
			}
			break;
		case "roster":
			if(!isHost && Array.isArray(message.peers)) {
				this.writePeers(message.peers);
			}
			break;
		case "bye":
			if(isHost) {
				this.links.delete(link.id);
				this.roster.delete(link.id);
				this.pushRoster();
			} else {
				this.closeTransport();
				this.setStatus({phase: "lost"});
				this.writePeers([]);
				this.say("The host has stopped sharing. Your copy keeps all the changes made so far.");
			}
			break;
	}
};

LanSync.prototype.mergeTombstones = function(theirs) {
	if(theirs && typeof theirs === "object") {
		const mine = this.getTombstones();
		Object.keys(theirs).forEach(title => {
			const when = +theirs[title];
			if(when && !this.wiki.tiddlerExists(title) && !(mine[title] >= when)) {
				this.setTombstone(title,when);
			}
		});
	}
};

// Guest: the host has said hello
LanSync.prototype.onWelcome = function(link,message) {
	const filter = typeof message.filter === "string" && message.filter ? message.filter : DEFAULT_FILTER;
	if(!this.state || filter !== this.filter) {
		this.filter = filter;
		this.buildState();
	}
	this.clock = Math.max(this.clock,message.clock | 0);
	this.joinClock = this.clock;
	this.setStatus({phase: "syncing", reply: "", "host-name": String(message.name || ""), "host-site": String(message.site || "")});
	this.say("Connected. Comparing the two wikis…");
	const manifest = {};
	this.state.forEach((held,title) => {
		if(held.h !== null) {
			manifest[title] = [held.h,modifiedOf(this.wiki.getTiddler(title))];
		}
	});
	this.send(link,{t: "manifest", m: manifest, tombstones: this.getTombstones()});
	this.sendPresence();
};

// Host: bring a joining wiki and this one into step
LanSync.prototype.reconcile = function(link,message) {
	const theirs = (message.m && typeof message.m === "object") ? message.m : {},
		theirTombstones = (message.tombstones && typeof message.tombstones === "object") ? message.tombstones : {},
		tombstones = this.getTombstones(),
		want = [], drop = [];
	let sent = 0;
	const give = (title,tiddler) => {
		const op = this.opFor(title,tiddler);
		op.force = true;
		this.send(link,op);
		sent++;
	};
	this.state.forEach((held,title) => {
		if(held.h === null) {
			return;
		}
		const tiddler = this.wiki.getTiddler(title),
			modified = modifiedOf(tiddler),
			other = theirs[title];
		if(!other) {
			if(+theirTombstones[title] > modified) {
				drop.push(title);
			} else {
				give(title,tiddler);
			}
		} else if(other[0] !== held.h) {
			if(+other[1] > modified || (+other[1] === modified && String(other[0]) > held.h)) {
				want.push(title);
			} else {
				give(title,tiddler);
			}
		}
	});
	Object.keys(theirs).forEach(title => {
		const held = this.state.get(title);
		if(held && held.h !== null) {
			return;
		}
		if(tombstones[title] > +theirs[title][1]) {
			// Deleted here since the guest's copy was last changed
			if(!held) {
				this.state.set(title,{h: null, c: 0, p: ""});
			}
			give(title,null);
		} else {
			want.push(title);
		}
	});
	this.mergeTombstones(theirTombstones);
	this.send(link,{t: "want", titles: want, tombstones: tombstones, sent: sent, dropped: drop.length});
	// Deleting here goes out to everyone as an ordinary change
	drop.forEach(title => this.wiki.deleteTiddler(title));
};

// Guest: the host has sent what we lacked, and asks for what it lacks
LanSync.prototype.onWant = function(link,message) {
	const titles = Array.isArray(message.titles) ? message.titles : [];
	this.mergeTombstones(message.tombstones);
	titles.forEach(title => {
		const held = this.state.get(title);
		if(held) {
			// A fresh stamp, so that it wins at the host
			held.c = ++this.clock;
			held.p = this.pid;
			this.send(link,this.opFor(title,held.h === null ? null : this.wiki.getTiddler(title)));
		}
	});
	this.setStatus({phase: "synced"});
	const received = (message.sent | 0), given = titles.length;
	this.say("In step with " + (this.status["host-name"] || "the host") + (received || given ? ": received " + received + " and sent " + given + " tiddler" + (received + given === 1 ? "" : "s") + "." : "."));
};

/* ---------------- Who is here, and what they are editing ---------------- */

LanSync.prototype.editing = function() {
	return Array.from(new Set(this.drafts.values()));
};

LanSync.prototype.sendPresence = function() {
	if(this.role === "host") {
		this.pushRoster();
	} else if(this.role === "guest") {
		this.links.forEach(link => this.send(link,{t: "presence", name: this.userName(), editing: this.editing()}));
	}
};

LanSync.prototype.pushRoster = function() {
	const peers = [{id: this.pid, name: this.userName(), editing: this.editing(), host: true}];
	this.roster.forEach((entry,id) => peers.push({id: id, name: entry.name, editing: entry.editing, away: entry.away}));
	this.links.forEach(link => this.send(link,{t: "roster", peers: peers}));
	this.writePeers(peers);
};

/* ---------------- Hosting ---------------- */

LanSync.prototype.startHost = function() {
	if(this.role) {
		return;
	}
	if(!this.ok) {
		return this.say("This browser can’t make direct connections from this page (WebRTC needs a secure context).",true);
	}
	this.role = "host";
	this.filter = this.wiki.getTiddlerText(FILTER,"").trim() || DEFAULT_FILTER;
	this.buildState();
	this.status = {};
	this.setStatus({role: "host", phase: "", invite: "", code: "", reply: "", count: "0"});
	this.say("Preparing a code…");
	// A link that opens this wiki is only any use to the others if the wiki is on the web
	const asLink = /^https?:$/.test(location.protocol);
	this.host = this.transport.host({
		onInvite: url => {
			this.setStatus({invite: url ? (asLink ? url : this.host.code) : "", code: url ? this.host.code : "", "invite-kind": asLink ? "link" : "code"});
			if(url && this.status.text === "Preparing a code…") {
				this.say("");
			}
		},
		onStatus: (text,isError) => this.say(text,isError),
		onJoin: (id,info) => {
			const link = this.openLink(id,text => this.host && this.host.send(id,text));
			this.roster.set(id,{name: String((info && info.name) || "Anonymous").slice(0,40), editing: []});
			this.send(link,{t: "welcome", clock: this.clock, filter: this.filter, name: this.userName(), site: this.wiki.getTiddlerText("$:/SiteTitle","")});
			this.pushRoster();
			this.say(this.roster.get(id).name + " has joined. The next person can scan now.");
		},
		onMessage: (id,envelope) => this.receive(this.links.get(id),envelope),
		onLost: id => {
			if(this.roster.has(id)) {
				this.roster.get(id).away = true;
				this.roster.get(id).editing = [];
				this.pushRoster();
			}
		},
		onGone: id => {
			this.links.delete(id);
			this.roster.delete(id);
			this.pushRoster();
		}
	});
	const host = this.host;
	host.start().then(() => {
		host.started = true;
		if(this.video && this.host === host) {
			this.host.watch(this.video);
		}
	});
};

// A reply code, pasted rather than seen by the camera
LanSync.prototype.accept = function(text) {
	if(this.host && text) {
		this.host.accept(text);
	}
};

// The <video> in the panel that shows what the host's camera sees
LanSync.prototype.attachCamera = function(video) {
	this.video = video;
	if(this.host && this.host.started) {
		this.host.watch(video);
	}
	clearInterval(this.cameraTimer);
	this.cameraTimer = setInterval(() => {
		if(this.video && !this.video.isConnected) {
			this.detachCamera(this.video);
		}
	},1000);
};

LanSync.prototype.detachCamera = function(video) {
	if(this.video === video) {
		clearInterval(this.cameraTimer);
		this.video = null;
		if(this.host) {
			this.host.unwatch();
		}
	}
};

LanSync.prototype.flipCamera = function() {
	if(this.host) {
		this.host.flip();
	}
};

/* ---------------- Joining ---------------- */

LanSync.prototype.join = async function(text) {
	if(this.role === "host") {
		return this.say("This wiki is sharing. Stop sharing before joining another.",true);
	}
	if(!this.ok) {
		return this.say("This browser can’t make direct connections from this page (WebRTC needs a secure context).",true);
	}
	try {
		this.transport.check(text,"O");
	} catch(e) {
		this.setStatus({role: this.role || ""});
		return this.say(e.message,true);
	}
	this.closeTransport();
	this.role = "guest";
	this.setStatus({role: "guest", phase: "replying", invite: "", code: "", reply: "", count: "0"});
	this.say("Making a reply…");
	const guest = this.guest = this.transport.guest({
		pid: this.pid,
		hello: () => ({name: this.userName()}),
		onReply: reply => {
			this.setStatus({reply: reply});
			this.say("Show this reply to the host’s camera.");
		},
		onOpen: () => {
			this.openLink("host",message => guest.send(message));
			this.setStatus({phase: "syncing", reply: ""});
			this.say("Connected…");
		},
		onMessage: envelope => this.receive(this.links.get("host"),envelope),
		onReconnecting: () => this.say("Lost the host. Reconnecting…"),
		onLost: () => {
			this.links.clear();
			this.setStatus({phase: "lost"});
			this.writePeers([]);
			this.say("Lost the connection to the host. Ask them for a new code: nothing here has been lost, and the two wikis will be compared again.",true);
		},
		onStatus: (message,isError) => this.say(message,isError)
	});
	try {
		await guest.join(text);
	} catch(e) {
		if(this.guest === guest) {
			this.say(e.message,true);
		}
	}
};

LanSync.prototype.scan = function() {
	if(this.role === "host") {
		return;
	}
	this.transport.scan("O").then(text => this.join(text),() => {});
};

/* ---------------- Leaving ---------------- */

LanSync.prototype.closeTransport = function() {
	const host = this.host, guest = this.guest;
	this.host = this.guest = null;
	this.links.clear();
	this.roster.clear();
	if(host) {
		host.unwatch();
		// Give the goodbyes a moment to go
		setTimeout(() => host.close(),400);
	}
	if(guest) {
		setTimeout(() => guest.close(),400);
	}
};

LanSync.prototype.leave = function() {
	this.links.forEach(link => link.raw('{"m":{"t":"bye"}}'));
	this.closeTransport();
	this.role = null;
	this.state = null;
	this.status = {};
	this.setStatus({role: ""});
	this.writePeers([]);
};

exports.LanSync = LanSync;
exports.hashTiddler = hashTiddler;
