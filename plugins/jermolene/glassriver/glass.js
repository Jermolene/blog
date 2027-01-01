/*\
title: $:/plugins/jermolene/glassriver/glass.js
type: application/javascript
module-type: storyview

Glass River storyview: tiddlers as squashy glass slabs over a background image.
The physics and rendering live in $:/plugins/jermolene/glassriver/engine.js;
this module just reports list changes to it.

\*/

"use strict";

var engine = require("$:/plugins/jermolene/glassriver/engine.js");

var GlassStoryView = function(listWidget) {
	this.listWidget = listWidget;
	engine.attach(listWidget,this);
};

GlassStoryView.prototype.navigateTo = function(historyInfo) {
	var listElementIndex = this.listWidget.findListItem(0,historyInfo.title);
	if(listElementIndex === undefined) {
		return;
	}
	var listItemWidget = this.listWidget.children[listElementIndex],
		targetElement = listItemWidget.findFirstDomNode();
	if(!targetElement || targetElement.nodeType === Node.TEXT_NODE) {
		return;
	}
	engine.navigated(historyInfo.title,historyInfo.fromPageRect);
	this.listWidget.dispatchEvent({type: "tm-scroll", target: targetElement});
};

GlassStoryView.prototype.insert = function(widget) {
	var el = widget.findFirstDomNode();
	if(el && el.nodeType === Node.ELEMENT_NODE) {
		engine.inserted(widget.parseTreeNode.itemTitle,el);
	}
};

GlassStoryView.prototype.remove = function(widget) {
	var el = widget.findFirstDomNode();
	if(el && el.nodeType === Node.ELEMENT_NODE) {
		if($tw.utils.domContains(el,el.ownerDocument.activeElement)) {
			el.ownerDocument.activeElement.blur();
		}
		engine.removed(widget.parseTreeNode.itemTitle);
	}
	widget.removeChildDomNodes();
};

GlassStoryView.prototype.refreshEnd = function() {
	engine.flushRemovals();
};

exports.glass = GlassStoryView;
