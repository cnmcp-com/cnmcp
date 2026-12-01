import React, { createContext, useContext } from "react";
const NavigationContext = createContext("/");
const usePathname = () => useContext(NavigationContext);
const useRouter = () => ({ push: (path) => window.location.assign(path), replace: (path) => window.location.replace(path), refresh: () => window.location.reload() });
function Link({ href, children, ...props }) {
  return <a href={href} {...props}>{children}</a>;
}
export {
  NavigationContext,
  Link as default,
  usePathname,
  useRouter
};
