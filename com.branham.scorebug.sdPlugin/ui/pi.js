// Property inspector glue: binds [data-setting] fields to the action's settings.
// Uses the Stream Deck WebSocket API directly so nothing loads from the internet.
'use strict';

var pi = { ws: null, uuid: '', settings: {} };

function piSend(event, payload) {
	if (pi.ws && pi.ws.readyState === 1) pi.ws.send(JSON.stringify(Object.assign({ event: event, context: pi.uuid }, payload)));
}

function piSave() {
	piSend('setSettings', { payload: pi.settings });
}

function piFields() {
	return Array.prototype.slice.call(document.querySelectorAll('[data-setting]'));
}

function piBind(el) {
	var key = el.getAttribute('data-setting');
	if (pi.settings[key] !== undefined) el.value = String(pi.settings[key]);
	else pi.settings[key] = el.value;
	el.addEventListener('input', function () {
		pi.settings[key] = el.value;
		piSave();
	});
}

// drop controls meant for other actions (data-for="foul")
function piFilterFor(actionUuid) {
	var name = actionUuid.split('.').pop();
	Array.prototype.slice.call(document.querySelectorAll('[data-for]')).forEach(function (el) {
		if (el.getAttribute('data-for').split(' ').indexOf(name) < 0) el.remove();
	});
}

function piOpen(port, registerEvent) {
	pi.ws = new WebSocket('ws://127.0.0.1:' + port);
	pi.ws.onopen = function () {
		pi.ws.send(JSON.stringify({ event: registerEvent, uuid: pi.uuid }));
		piFields().forEach(piBind);
		piSave();
	};
}

window.connectElgatoStreamDeckSocket = function (port, inUUID, registerEvent, info, actionInfo) {
	var action = JSON.parse(actionInfo);
	pi.uuid = inUUID;
	pi.settings = (action.payload && action.payload.settings) || {};
	piFilterFor(action.action);
	piOpen(port, registerEvent);
};
