import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";

type Theme = "light" | "dark";

type ThemeProviderProps = {
  children: ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
};

const ThemeProviderContext = createContext<ThemeProviderState | null>(null);

export function ThemeProvider({
  children,
  storageKey = "infrascan-theme-v2",
}: ThemeProviderProps) {
  const theme: Theme = "light";

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    try {
      localStorage.setItem(storageKey, "light");
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const setTheme = useCallback((_nextTheme: Theme) => {}, []);
  const toggleTheme = useCallback(() => {}, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [setTheme, toggleTheme],
  );

  return (
    <ThemeProviderContext.Provider value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeProviderContext);

  if (!context) {
    return {
      theme: "light" as Theme,
      setTheme: () => {},
      toggleTheme: () => {},
    };
  }

  return context;
}
