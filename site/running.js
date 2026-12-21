// Shows one sport's instructions, with links to its topics. The sport and the topic are kept in the address,
// as in running.html#soccer or running.html#soccer-3, so a link or a reload opens the same place.
(function () {
	var sport = document.getElementById("sport");
	var control = document.getElementById("control");
	var topics = document.getElementById("topics");
	var parts = document.querySelectorAll("[data-sport]"); // each lists the sports it is for

	function topicLink(h, i) {
		var a = document.createElement("a");
		h.id = sport.value + "-" + (i + 1);
		a.href = "#" + h.id;
		a.textContent = h.textContent;
		return a;
	}

	function show() {
		parts.forEach(function (p) { p.hidden = p.dataset.sport.split(" ").indexOf(sport.value) === -1; });
		control.hidden = topics.hidden = sport.value === "";
		var shown = Array.prototype.filter.call(document.querySelectorAll("[data-sport] h3"), function (h) { return !h.closest("[hidden]"); });
		topics.replaceChildren.apply(topics, shown.map(topicLink));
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
