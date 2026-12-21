import { moveIfOldAddress, takeMovedData } from "./game/move";

// The old address sends players (and their accounts) to the new one. Done before the game's own
// modules load, so they read the moved accounts and settings.
if (!moveIfOldAddress()) {
  takeMovedData();
  void import("./start").then((m) => m.start());
}
