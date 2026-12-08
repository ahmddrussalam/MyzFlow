import { existsSync } from "node:fs";
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setOverwriteOutput(true);
Config.setCodec("h264");
Config.setCrf(18);

// Use the installed Microsoft Edge when there is one, instead of downloading a separate Chrome.
const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
if (existsSync(edge)) Config.setBrowserExecutable(edge);
