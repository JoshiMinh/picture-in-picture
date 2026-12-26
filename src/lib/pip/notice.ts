/** In-page message, offering native PiP when captioned PiP cannot start. */
export function showNotice(message: string, video?: HTMLVideoElement): void {
  document.getElementById("__extension_pip_notice")?.remove();
  const host = document.createElement("div");
  host.id = "__extension_pip_notice";
  host.style.cssText = "position:fixed;right:20px;top:20px;z-index:2147483647";
  const shadow = host.attachShadow({ mode: "closed" });
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.style.cssText =
    "background:#202124;color:#fff;padding:14px;border-radius:8px;font:14px/1.4 system-ui;max-width:300px;box-shadow:0 2px 12px #0006";
  const label = document.createElement("div");
  label.textContent = message;
  box.append(label);

  const addButton = (text: string, onClick: (button: HTMLButtonElement) => void) => {
    const button = document.createElement("button");
    button.textContent = text;
    button.style.cssText = "margin:10px 8px 0 0;cursor:pointer";
    button.addEventListener("click", () => onClick(button));
    box.append(button);
  };

  if (video && !video.disablePictureInPicture && video.requestPictureInPicture) {
    addButton("Open PiP without subtitles", async (button) => {
      try {
        await video.requestPictureInPicture();
        host.remove();
      } catch {
        label.textContent = "The browser also blocked native PiP for this video.";
        button.remove();
      }
    });
  }
  addButton("Dismiss", () => host.remove());
  shadow.append(box);
  document.documentElement.append(host);
  setTimeout(() => host.remove(), 20000);
}
