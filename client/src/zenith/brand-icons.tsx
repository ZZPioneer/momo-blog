/**
 * lucide-react 1.x 移除了品牌图标（Instagram / Youtube / Github）。
 * 这里用与 lucide 相同调用约定的内联 SVG 补齐，保证移植的原站组件视觉 1:1。
 */
import React from "react";

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number | string };

function makeIcon(path: React.ReactNode, viewBox = "0 0 24 24") {
  const Icon: React.FC<IconProps> = ({ size = 24, ...rest }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {path}
    </svg>
  );
  return Icon;
}

export const Instagram = makeIcon(
  <>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </>,
);

export const Youtube = makeIcon(
  <>
    <path d="M2.5 17a3 3 0 0 0 3 3h13a3 3 0 0 0 3-3v-10a3 3 0 0 0-3-3h-13a3 3 0 0 0-3 3z" />
    <path d="m10 15 5-4-5-4z" fill="currentColor" stroke="none" />
  </>,
);

export const Github = makeIcon(
  <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />,
);
