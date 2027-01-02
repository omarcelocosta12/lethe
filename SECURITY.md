# Security

What LETHE protects against, what it does not, and how each claim was checked. Last reviewed on 2 January 2027, for version 0.8.0.

## Where your data goes

- **Web pages.** The file is read in the browser's memory and disappears when you close or reload the page. Nothing is stored: no cookies, no local storage, no history, no analytics.
- **Command line.** It reads the file you name and writes only the output file you name. It refuses to write over the original.

Automated tests load files, run the attacks and save the results in Chromium, Firefox and WebKit, the engine behind Safari, and fail if the page makes any network request along the way.

## Protections in place

| Risk | What LETHE does |
|---|---|
| A script sends your data out | The content security policy allows only this project's own scripts and blocks fetch, XHR, WebSocket, external images and forms. See the limits below |
| A file injects HTML or scripts | File content enters the page as text only. In browsers that support Trusted Types, the browser itself refuses HTML built from text |
| A cell runs as a formula | Values that start with `=`, `+`, `-`, `@` or similar are neutralised in the saved CSV. Excel formulas are never calculated and macros are never read |
| A small file expands to fill the memory | Limits on file size, unpacked size, rows, columns, cells and XML elements. XML with a `DOCTYPE` is refused |
| A very long text freezes the search | Long cells are searched in pieces of 2,000 characters |
| Another site shows LETHE inside a frame | The page hides itself and offers a link to open it on its own |
| Error messages reveal data | Messages carry file names, column titles, line numbers and counts, never cell values. Nothing is written to the console |
| A dependency is tampered with | The site has no external libraries. The tests use exact versions, and the GitHub Actions are pinned to a commit |

## Known limits

- **The policy is not a sealed box.** It cannot stop a script from leaving for another address with data in the link, and in our test on Chromium a WebRTC connection got past it. LETHE's code does neither. This would matter only if malicious code got into the published site.
- **You are trusting the published site.** If the repository or the hosting account were taken over, the page could be changed. For very sensitive files, download the repository, review it and run it offline with `python -m http.server -d docs`.
- **Browser extensions** can read any page you open, including this one.
- **The address is shared.** Every site under the same `github.io` account shares browser storage. That is why LETHE stores nothing.
- **Hosting headers.** GitHub Pages does not let us send security headers. The frame protection runs as a script, so it is weaker than a header.
- **A hostile file can still make the page slow** or stop responding. It stays inside that tab: close it.
- **If the file has no header row**, its first record is read as column titles, and those do appear on screen and in the report.
- **CSV files have no standard.** Opened with a different separator, a value can split into cells that were not checked for formulas.
- **The fixed file is not proven anonymous.** See what LETHE does not prove in the [README](README.md).
- **Tested by automation.** The tests run Chromium, Firefox and WebKit. Safari itself, phones and screen readers have not been tested by hand.
- **Test tools.** On 2 January 2027, two libraries used only by the tests had known flaws: Pillow (CVE-2026-137940, no fix listed) and docutils (CVE-2026-144963 and CVE-2026-144966, fixed in 0.23.1). We cannot update docutils yet, because pyCANON requires exactly 0.23. Neither library is part of the site or of the command line, and the tests do not give them outside files.

## Reporting a problem

Open an issue saying that you found a security problem, without the details and **without any personal data**, and we will arrange a private way to talk. Use invented data in any example.
