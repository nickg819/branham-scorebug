// Shows one sport's instructions. The sport is kept in the address, as in running.html#soccer, so a link or a reload opens it.
(function () {
	var sport = document.getElementById("sport");
	var control = document.getElementById("control");
	var groups = document.querySelectorAll("[data-sport]");

	function show() {
		groups.forEach(function (g) { g.hidden = g.dataset.sport !== sport.value; });
		control.hidden = sport.value === "";
	}

	function fromAddress() {
		sport.value = location.hash.slice(1);
		if (sport.selectedIndex === -1) sport.value = "";
		show();
	}

	fromAddress();
	window.addEventListener("hashchange", fromAddress);
	sport.addEventListener("change", function () {
		history.replaceState(null, "", sport.value ? "#" + sport.value : location.pathname);
		show();
	});
})();
