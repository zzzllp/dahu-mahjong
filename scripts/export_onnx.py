"""Export nikmomo/Mahjong-YOLO PyTorch weights to ONNX + labels.json for browser inference."""

import json
from pathlib import Path
import urllib.request
from ultralytics import YOLO

WEIGHTS_URL = (
    "https://raw.githubusercontent.com/nikmomo/Mahjong-YOLO/main/"
    "trained_models_v2/yolo11n_best.pt"
)


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    models_dir = root / "public" / "models"
    models_dir.mkdir(parents=True, exist_ok=True)
    pt_path = models_dir / "yolo11n_best.pt"
    onnx_target = models_dir / "mahjong-yolo.onnx"
    labels_target = models_dir / "labels.json"

    if not pt_path.exists():
        print(f"Downloading {WEIGHTS_URL} -> {pt_path}")
        urllib.request.urlretrieve(WEIGHTS_URL, pt_path)

    model = YOLO(str(pt_path))
    names = model.names
    if isinstance(names, dict):
        ordered_labels = [str(names[i]) for i in sorted(names.keys())]
    else:
        ordered_labels = [str(x) for x in names]
    labels_target.write_text(
        json.dumps(ordered_labels, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"Ready: {labels_target} ({len(ordered_labels)} classes)")

    exported = Path(model.export(format="onnx", imgsz=640, simplify=False, opset=12))
    if exported.resolve() != onnx_target.resolve():
        exported.replace(onnx_target)
    print(f"Ready: {onnx_target} ({onnx_target.stat().st_size / 1024 / 1024:.2f} MB)")


if __name__ == "__main__":
    main()
