// Remembers today's checks on this computer. A new day starts with an empty list, so last game's checks never carry over.
(function () {
	var KEY = "branham-scorebug-checklist";
	var boxes = Array.prototype.slice.call(document.querySelectorAll(".g-check input"));
	var clear = document.getElementById("clear");
	var today = new Date().toDateString();

	function label(box) { return box.parentNode.textContent.trim(); }

	function saved() {
		try {
			var s = JSON.parse(localStorage.getItem(KEY));
			return s && s.day === today && Array.isArray(s.done) ? s.done : [];
		} catch (e) { return []; }
	}

	// storage can be blocked; the boxes still work without it
	function save() {
		var done = boxes.filter(function (b) { return b.checked; }).map(label);
		try { localStorage.setItem(KEY, JSON.stringify({ day: today, done: done })); } catch (e) { /* not saved */ }
	}

	var done = saved();
	boxes.forEach(function (b) {
		b.checked = done.indexOf(label(b)) !== -1;
		b.addEventListener("change", save);
	});
	clear.addEventListener("click", function () {
		boxes.forEach(function (b) { b.checked = false; });
		save();
	});
	clear.hidden = false;
})();
