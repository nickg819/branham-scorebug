// The one place the plugin download link is set. Set OWNER and REPO once the GitHub repository exists.
(function () {
	var OWNER = "nickg819";
	var REPO = "branham-scorebug";
	var FILE = "com.branham.scorebug.streamDeckPlugin";
	var ready = OWNER !== "" && REPO !== "";
	var url = "https://github.com/" + OWNER + "/" + REPO + "/releases/latest/download/" + FILE;
	document.querySelectorAll("a[data-release]").forEach(function (a) {
		if (ready) {
			a.setAttribute("href", url);
		} else {
			a.removeAttribute("href");
			a.setAttribute("aria-disabled", "true");
			a.textContent = "Download link coming soon";
		}
	});
})();
