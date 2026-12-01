import React from "react";
import { hydrateRoot } from "react-dom/client";
import App from "./app.jsx";
const page = JSON.parse(document.getElementById("cnmcp-page").textContent);
hydrateRoot(document.getElementById("root"), <App page={page} />);
