// Shows one sport's list, with its own checks. The sport and the checks are kept on this computer for the day,
// so the page starts over on "Select sport" and last game's checks never carry over.
(function () {
	var KEY = "branham-scorebug-checklist";
	var SHARED_FOLDERS = { softball: "Baseball", flag: "Football" }; // on the Stream Deck
	var today = new Date().toDateString();
	var sport = document.getElementById("sport");
	var list = document.getElementById("list");
	var boxes = Array.prototype.slice.call(list.querySelectorAll("input"));
	var state = load();

	// storage can be blocked; the page still works without it
	function load() {
		try {
			var s = JSON.parse(localStorage.getItem(KEY));
			if (s && s.day === today && s.done && !Array.isArray(s.done)) return s;
		} catch (e) { /* start over */ }
		return { day: today, sport: "", done: {} };
	}
	function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* not saved */ } }

	function label(box) { return box.parentNode.textContent.trim(); }

	// steps with no data-sport belong to every sport
	function inSport(item) { return !item.dataset.sport || item.dataset.sport.split(" ").indexOf(sport.value) !== -1; }

	function fill(which, text) { list.querySelectorAll(which).forEach(function (el) { el.textContent = text; }); }

	function show() {
		var name = sport.options[sport.selectedIndex].text;
		fill("[data-sport-name]", name);
		fill("[data-folder-name]", SHARED_FOLDERS[sport.value] || name);
		var done = state.done[sport.value] || [];
		boxes.forEach(function (b) {
			b.closest("li").hidden = !inSport(b.closest("li"));
			b.checked = done.indexOf(label(b)) !== -1;
		});
		list.hidden = sport.value === "";
		document.getElementById("running").href = "running.html#" + sport.value;
	}

	function saveChecks() {
		state.done[sport.value] = boxes.filter(function (b) { return b.checked; }).map(label);
		save();
	}

	sport.value = state.sport;
	if (sport.selectedIndex === -1) sport.value = "";
	show();
	sport.addEventListener("change", function () {
		state.sport = sport.value;
		save();
		show();
	});
	list.addEventListener("change", saveChecks);
	document.getElementById("clear").addEventListener("click", function () {
		boxes.forEach(function (b) { b.checked = false; });
		saveChecks();
	});
})();
