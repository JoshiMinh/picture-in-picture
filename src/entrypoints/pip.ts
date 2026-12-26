import { defineUnlistedScript } from "wxt/utils/define-unlisted-script";
import { togglePip } from "../lib/pip/toggle";

export default defineUnlistedScript(() => {
  togglePip().catch(() => {});
});
