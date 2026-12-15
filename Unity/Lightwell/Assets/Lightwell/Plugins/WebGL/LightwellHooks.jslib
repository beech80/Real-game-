// Test hook for the WebGL smoke test, active only with the #test URL flag: mirrors run state onto window.__lightwell.
mergeInto(LibraryManager.library, {
  LW_Report: function (ptr) {
    try { window.__lightwell = JSON.parse(UTF8ToString(ptr)); } catch (e) { }
  }
});
