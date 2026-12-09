// A line drawing of the Next.js mark (an N in a circle), in the same stroke style as the other logos here.
const NextJs = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width={24} height={24} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <circle cx={12} cy={12} r={10.25} stroke="currentColor" strokeWidth={1.5} />
    <path d="M8.75 16V8l7.5 9.75" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15.25 8v5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
  </svg>
);

export default NextJs;
