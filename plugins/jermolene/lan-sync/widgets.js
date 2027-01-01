/*\
title: $:/plugins/jermolene/lan-sync/widgets.js
type: application/javascript
module-type: widget

<$lan-sync-qr text="..."/> draws a QR code. <$lan-sync-camera/> shows the camera that watches for reply codes while hosting.
\*/
"use strict";

const Widget = require("$:/core/modules/widgets/widget.js").widget;

const QrWidget = function(parseTreeNode,options) {
	this.initialise(parseTreeNode,options);
};

QrWidget.prototype = new Widget();

QrWidget.prototype.render = function(parent,nextSibling) {
	this.parentDomNode = parent;
	this.computeAttributes();
	const text = this.getAttribute("text",""),
		canvas = this.document.createElement("canvas");
	canvas.className = "lan-sync-qr";
	if($tw.browser && text && canvas.getContext) {
		require("$:/plugins/jermolene/lan-sync/lan.js").drawQR(canvas,text);
	}
	parent.insertBefore(canvas,nextSibling);
	this.domNodes.push(canvas);
};

QrWidget.prototype.refresh = function(changedTiddlers) {
	if(this.computeAttributes().text) {
		this.refreshSelf();
		return true;
	}
	return false;
};

const CameraWidget = function(parseTreeNode,options) {
	this.initialise(parseTreeNode,options);
};

CameraWidget.prototype = new Widget();

CameraWidget.prototype.render = function(parent,nextSibling) {
	this.parentDomNode = parent;
	const video = this.video = this.document.createElement("video");
	video.className = "lan-sync-camera";
	video.setAttribute("playsinline","");
	video.setAttribute("muted","");
	parent.insertBefore(video,nextSibling);
	this.domNodes.push(video);
	if($tw.browser && $tw.lanSync) {
		$tw.lanSync.attachCamera(video);
	}
};

CameraWidget.prototype.refresh = function(changedTiddlers) {
	return false;
};

CameraWidget.prototype.onDestroy = function() {
	if($tw.browser && $tw.lanSync) {
		$tw.lanSync.detachCamera(this.video);
	}
};

exports["lan-sync-qr"] = QrWidget;
exports["lan-sync-camera"] = CameraWidget;
