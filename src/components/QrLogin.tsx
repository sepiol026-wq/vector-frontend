"use client";

import { memo } from "react";
import { QRCodeSVG } from "qrcode.react";
import "./login-qr.css";

/** Keep four full quiet modules and the three finder patterns intact in every theme. */
export const QrLogin = memo(function QrLogin({value, label}: {value: string; label: string}) {
  return <div className="qr-code">
    <QRCodeSVG value={value} level="H" size={256} marginSize={4} role="img" aria-label={label}
      bgColor="#f9fffd" fgColor="#061915"
      imageSettings={{src:"/vector-qr.svg", width:38, height:38, excavate:true}}/>
  </div>;
});
