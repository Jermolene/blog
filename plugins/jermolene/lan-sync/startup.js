/*\
title: $:/plugins/jermolene/lan-sync/startup.js
type: application/javascript
module-type: startup

Starts LAN sync, wires up its messages, and catches join codes arriving in the address
\*/
"use strict";

exports.name = "lan-sync";
exports.platforms = ["browser"];
exports.after = ["rootwidget"];
exports.before = ["story"];
exports.synchronous = true;

const PANEL = "$:/plugins/jermolene/lan-sync/panel",
	PASTE = "$:/temp/lan-sync/paste";

// A join link is this wiki's address with the code after the #, which TiddlyWiki would otherwise take for a permalink
const CODE = /^TW\d+O[0-9A-Z+\-.\/:]+\*$/;

exports.startup = function() {
	const LAN = require("$:/plugins/jermolene/lan-sync/lan.js"),
		LanSync = require("$:/plugins/jermolene/lan-sync/sync.js").LanSync,
		sync = $tw.lanSync = new LanSync($tw.wiki);
	const takeCode = function() {
		const text = location.href;
		if(text.indexOf("#") === -1 || !CODE.test(LAN.codeOf(text))) {
			return null;
		}
		try {
			history.replaceState(null,"",location.pathname + location.search);
		} catch(e) {}
		// The boot code has already read the address, and the story would put the code back
		$tw.locationHash = "#";
		return text;
	};
	const joinWith = function(text) {
		$tw.wiki.deleteTiddler(PASTE);
		sync.join(text);
		const story = new $tw.Story({wiki: $tw.wiki});
		story.addToStory(PANEL);
		story.addToHistory(PANEL);
	};
	const listen = (type,handler) => $tw.rootWidget.addEventListener(type,function(event) {
		handler(event);
		return false;
	});
	listen("tm-lan-sync-host",() => sync.startHost());
	listen("tm-lan-sync-leave",() => sync.leave());
	listen("tm-lan-sync-scan",() => sync.scan());
	listen("tm-lan-sync-flip",() => sync.flipCamera());
	listen("tm-lan-sync-join",event => {
		if(event.param) {
			joinWith(event.param);
		}
	});
	listen("tm-lan-sync-accept",event => {
		sync.accept(event.param);
		$tw.wiki.deleteTiddler(PASTE);
	});
	// Opened from a join link: join once the story is up
	const code = takeCode();
	if(code) {
		setTimeout(() => joinWith(code),0);
	}
	// A join link scanned while this wiki is already open in the tab. This listener is added before the story's own
	window.addEventListener("hashchange",function(event) {
		const text = takeCode();
		if(text) {
			event.stopImmediatePropagation();
			joinWith(text);
		}
	});
	// Leaving the page: tell the others straight away
	window.addEventListener("pagehide",function() {
		sync.links.forEach(link => link.raw('{"m":{"t":"bye"}}'));
	});
};
