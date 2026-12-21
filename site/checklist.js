// Remembers the sport, and today's checks, on this computer. A new day starts with an empty list, so last game's checks never carry over.
(function () {
	var CHECKS = "branham-scorebug-checklist";
	var SPORT = "branham-scorebug-checklist-sport";
	var boxes = Array.prototype.slice.call(document.querySelectorAll(".g-check input"));
	var sport = document.getElementById("sport");
	var today = new Date().toDateString();

	// storage can be blocked; the page still works without it
	function read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }
	function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* not saved */ } }

	function label(box) { return box.parentNode.textContent.trim(); }

	function saveChecks() {
		write(CHECKS, { day: today, done: boxes.filter(function (b) { return b.checked; }).map(label) });
	}

	// steps with no data-sport are for every sport
	function showSport() {
		boxes.forEach(function (b) {
			var item = b.closest("li");
			var only = item.dataset.sport;
			item.hidden = Boolean(sport.value && only && only.split(" ").indexOf(sport.value) === -1);
		});
	}

	var saved = read(CHECKS);
	var done = saved && saved.day === today && Array.isArray(saved.done) ? saved.done : [];
	boxes.forEach(function (b) {
		b.checked = done.indexOf(label(b)) !== -1;
		b.addEventListener("change", saveChecks);
	});
	sport.value = read(SPORT) || "";
	if (sport.selectedIndex === -1) sport.value = "";
	showSport();
	sport.addEventListener("change", function () {
		write(SPORT, sport.value);
		showSport();
	});
	document.getElementById("clear").addEventListener("click", function () {
		boxes.forEach(function (b) { b.checked = false; });
		saveChecks();
	});
	document.getElementById("tools").hidden = false;
})();
