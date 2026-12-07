import { PROTOCOL_VERSION } from "@arcade/shared";

import "./styles.css";

const status = document.querySelector<HTMLParagraphElement>("#status");

if (status) {
  status.textContent = `协议 v${PROTOCOL_VERSION} · Bridge 接入与确定性循环将在 M0-5 实现`;
}
