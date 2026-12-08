import { useEffect, useRef, useState } from "react";

import type { InputMode } from "@arcade/shared";

import { INPUT_MODE_LABEL } from "../games";

export interface ShareCardProps {
  gameTitle: string;
  score: number;
  rank: number | null;
  inputMode: InputMode;
}

const WIDTH = 640;
const HEIGHT = 360;

function draw(
  context: CanvasRenderingContext2D,
  props: ShareCardProps,
): void {
  const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, "#0b1a2a");
  gradient.addColorStop(1, "#16233a");
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  context.strokeStyle = "rgba(94, 234, 212, 0.22)";
  context.lineWidth = 1;
  for (let x = 0; x <= WIDTH; x += 32) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, HEIGHT);
    context.stroke();
  }
  for (let y = 0; y <= HEIGHT; y += 32) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(WIDTH, y);
    context.stroke();
  }

  context.fillStyle = "#5eead4";
  context.font = "bold 16px ui-monospace, monospace";
  context.fillText("WEB ARCADE", 40, 56);

  context.fillStyle = "#e6edf3";
  context.font = "bold 34px ui-monospace, monospace";
  context.fillText(props.gameTitle, 40, 108);

  context.fillStyle = "#8b98a9";
  context.font = "16px ui-monospace, monospace";
  context.fillText("本局得分", 40, 154);

  context.fillStyle = "#5eead4";
  context.font = "bold 84px ui-monospace, monospace";
  context.fillText(String(props.score), 40, 240);

  context.fillStyle = "#e6edf3";
  context.font = "20px ui-monospace, monospace";
  context.fillText(
    props.rank === null ? "本地模式" : `排名 #${props.rank}`,
    40,
    292,
  );

  context.fillStyle = "#8b98a9";
  context.font = "16px ui-monospace, monospace";
  context.fillText(
    `${INPUT_MODE_LABEL[props.inputMode]} · ${new Date().toLocaleDateString()}`,
    40,
    324,
  );

  context.textAlign = "right";
  context.fillStyle = "rgba(94, 234, 212, 0.5)";
  context.font = "bold 64px ui-monospace, monospace";
  context.fillText("⚡", WIDTH - 40, HEIGHT - 40);
  context.textAlign = "start";
}

export function ShareCard(props: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (context === null || context === undefined) {
      return;
    }
    draw(context, props);

    setCanShare(typeof navigator.canShare === "function");
  }, [props]);

  const toBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      canvasRef.current?.toBlob((blob) => resolve(blob), "image/png");
    });

  const download = async (): Promise<void> => {
    const blob = await toBlob();
    if (blob === null) {
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${props.gameTitle}-${props.score}.png`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const share = async (): Promise<void> => {
    const blob = await toBlob();
    if (blob === null) {
      return;
    }
    const file = new File([blob], `${props.gameTitle}-${props.score}.png`, {
      type: "image/png",
    });
    if (!navigator.canShare?.({ files: [file] })) {
      return;
    }
    await navigator.share({
      title: `${props.gameTitle} · ${props.score} 分`,
      files: [file],
    });
  };

  return (
    <section className="share-card">
      <h2>战绩分享卡</h2>
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} />
      <div className="share-card__actions">
        <button type="button" className="primary" onClick={() => void download()}>
          下载图片
        </button>
        {canShare && (
          <button type="button" onClick={() => void share()}>
            系统分享
          </button>
        )}
      </div>
    </section>
  );
}
