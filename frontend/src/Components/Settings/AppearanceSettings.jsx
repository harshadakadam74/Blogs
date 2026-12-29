import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const themeKey = "scriptora-theme";

function AppearanceSettings() {
  const [darkMode, setDarkMode] = useState(
    () => window.localStorage.getItem(themeKey) === "dark",
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    window.localStorage.setItem(themeKey, darkMode ? "dark" : "light");
  }, [darkMode]);

  return (
    <div id="appearance" className="mx-auto max-w-3xl rounded-3xl bg-white p-8 shadow-lg">
      <div className="mb-6 flex items-center gap-3">
        {darkMode ? <Moon className="text-indigo-600" /> : <Sun className="text-amber-500" />}
        <h2 className="text-2xl font-bold">Appearance</h2>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold">Dark Mode</h3>
          <p className="text-sm text-gray-500">Switch between light and dark theme.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={darkMode}
          aria-label="Dark mode"
          onClick={() => setDarkMode((enabled) => !enabled)}
          className={`relative h-8 w-14 rounded-full transition-all ${darkMode ? "bg-emerald-600" : "bg-gray-300"}`}
        >
          <span
            className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white transition-all ${darkMode ? "translate-x-6" : ""}`}
          />
        </button>
      </div>
    </div>
  );
}

export default AppearanceSettings;
