export interface MenuItem {
  label: string;
  /** Marks the choice in use; leave out for plain actions. */
  checked?: boolean;
  run(): void;
}

/** The small list above a toolbar button. One is open at a time. */
export function createMenu(doc: Document) {
  const element = doc.createElement("div");
  element.className = "menu";
  element.hidden = true;
  element.setAttribute("role", "menu");
  let anchor: HTMLElement | undefined;

  function close(): void {
    element.hidden = true;
    anchor?.setAttribute("aria-expanded", "false");
    anchor = undefined;
  }

  function open(button: HTMLElement, items: MenuItem[]): void {
    close();
    anchor = button;
    button.setAttribute("aria-expanded", "true");
    element.replaceChildren(
      ...items.map((item) => {
        const node = doc.createElement("button");
        node.type = "button";
        node.textContent = item.label;
        node.setAttribute("role", item.checked === undefined ? "menuitem" : "menuitemradio");
        if (item.checked !== undefined) node.setAttribute("aria-checked", String(item.checked));
        node.addEventListener("click", () => {
          close();
          item.run();
        });
        return node;
      }),
    );
    element.hidden = false;
    // Line up with the right edge of the button that opened it.
    const fromRight = doc.documentElement.clientWidth - button.getBoundingClientRect().right;
    element.style.right = `${Math.max(fromRight - 4, 8)}px`;
    element.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "nearest" });
  }

  return {
    element,
    close,
    /** Opens the list under `button`, or closes it if it is already showing. */
    toggle(button: HTMLElement, items: MenuItem[]): void {
      if (anchor === button) close();
      else open(button, items);
    },
    contains: (node: Node) => element.contains(node) || !!anchor?.contains(node),
  };
}
