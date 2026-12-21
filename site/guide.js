// One-time setup stays folded on this computer once the operator folds it.
(function () {
	var KEY = "branham-scorebug-setup-folded";
	var once = document.getElementById("once");
	var done = document.getElementById("once-done");

	// storage can be blocked; the section still folds without it
	function read() { try { return localStorage.getItem(KEY) === "yes"; } catch (e) { return false; } }
	function save() { try { localStorage.setItem(KEY, once.open ? "no" : "yes"); } catch (e) { /* not saved */ } }

	if (read()) once.open = false;
	once.addEventListener("toggle", save);
	done.addEventListener("click", function () {
		once.open = false;
		once.scrollIntoView({ block: "start" });
		once.querySelector("summary").focus({ preventScroll: true });
	});
	done.hidden = false;
})();
