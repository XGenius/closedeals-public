import { Button } from "./ui/button";
import { useTheme } from "../lib/theme";

export default function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();

  const toggleTheme = () => {
    if (theme === "system") {
      setTheme(resolvedTheme === "dark" ? "light" : "dark");
    } else {
      setTheme(theme === "dark" ? "light" : "dark");
    }
  };

  return (
    <Button variant="ghost" size="sm" onClick={toggleTheme}>
      {resolvedTheme === "dark" ? "Light" : "Dark"}
    </Button>
  );
}
