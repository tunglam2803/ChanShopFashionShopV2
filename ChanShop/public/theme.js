// Apply the saved palette before the first paint.
      try {
        if (localStorage.getItem("chanshop:theme") === "light")
          document.documentElement.dataset.theme = "light";
      } catch { /* Storage may be disabled in private browsing. */ }