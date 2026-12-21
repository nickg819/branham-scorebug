// Shows one sport's instructions, with links to its topics. The sport and the topic are kept in the address,
// as in running.html#soccer or running.html#soccer-3, so a link or a reload opens the same place.
(function () {
	var sport = document.getElementById("sport");
	var control = document.getElementById("control");
	var topics = document.getElementById("topics");
	var groups = document.querySelectorAll("[data-sport]");

	groups.forEach(function (g) {
		g.querySelectorAll("h3").forEach(function (h, i) { h.id = g.dataset.sport + "-" + (i + 1); });
	});

	function topicLink(h) {
		var a = document.createElement("a");
		a.href = "#" + h.id;
		a.textContent = h.firstChild.textContent.trim();
		return a;
	}

	function show() {
		groups.forEach(function (g) { g.hidden = g.dataset.sport !== sport.value; });
		control.hidden = topics.hidden = sport.value === "";
		var shown = document.querySelectorAll("[data-sport]:not([hidden]) h3");
		topics.replaceChildren.apply(topics, Array.prototype.map.call(shown, topicLink));
	}

	function fromAddress() {
		var hash = location.hash.slice(1);
		var picked = hash.split("-")[0];
		if (picked !== sport.value || topics.hidden) {
			sport.value = picked;
			if (sport.selectedIndex === -1) sport.value = "";
			show();
		}
		var topic = hash.indexOf("-") > 0 && document.getElementById(hash);
		if (topic) topic.scrollIntoView();
	}

	fromAddress();
	window.addEventListener("hashchange", fromAddress);
	sport.addEventListener("change", function () {
		history.replaceState(null, "", sport.value ? "#" + sport.value : location.pathname);
		show();
	});
})();
