import { useEffect, useState } from "react";
import Kiosk from "./Kiosk.jsx";
import Admin from "./admin/Admin.jsx";

export function navigate(path) {
  if (location.pathname !== path) history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export default function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    window.addEventListener("popstate", on);
    return () => window.removeEventListener("popstate", on);
  }, []);
  return path.startsWith("/admin") ? <Admin path={path} /> : <Kiosk />;
}
