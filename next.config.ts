import type { NextConfig } from "next";

// Plain HTML, CSS and JS: the page needs no server and can sit on any free host.
// GitHub Pages serves it from /<repository name>, which the deploy workflow passes in.
const config: NextConfig = { output: "export", basePath: process.env.BASE_PATH ?? "" };
export default config;
