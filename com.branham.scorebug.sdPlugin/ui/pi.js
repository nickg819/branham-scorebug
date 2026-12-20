// Property inspector glue: binds [data-setting] fields to the action's settings.
// Uses the Stream Deck WebSocket API directly so nothing loads from the internet.
(function () {
	var ws = null;
	var uuid = '';
	var settings = {};

	function send(event, payload) {
		if (ws && ws.readyState === 1) ws.send(JSON.stringify(Object.assign({ event: event, context: uuid }, payload)));
	}

	function save() {
		send('setSettings', { payload: settings });
	}

	function fields() {
		return Array.prototype.slice.call(document.querySelectorAll('[data-setting]'));
	}

	function bind(el) {
		var key = el.getAttribute('data-setting');
		if (settings[key] !== undefined) el.value = String(settings[key]);
		else settings[key] = el.value;
		el.addEventListener('input', function () {
			settings[key] = el.value;
			save();
		});
	}

	// drop controls meant for other actions (data-for="foul")
	function filterFor(actionUuid) {
		var name = actionUuid.split('.').pop();
		Array.prototype.slice.call(document.querySelectorAll('[data-for]')).forEach(function (el) {
			if (el.getAttribute('data-for').split(' ').indexOf(name) < 0) el.remove();
		});
	}

	window.connectElgatoStreamDeckSocket = function (port, inUUID, registerEvent, info, actionInfo) {
		var action = JSON.parse(actionInfo);
		uuid = inUUID;
		settings = (action.payload && action.payload.settings) || {};
		filterFor(action.action);
		ws = new WebSocket('ws://127.0.0.1:' + port);
		ws.onopen = function () {
			ws.send(JSON.stringify({ event: registerEvent, uuid: inUUID }));
			fields().forEach(bind);
			save();
		};
	};
})();
