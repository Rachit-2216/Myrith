"use client";
import {
  Children,
  cloneElement,
  isValidElement,
  type ReactNode,
  type CSSProperties,
} from "react";
import { m as motion } from "motion/react";
export function AnimatedAmount({ value }: { value: string }) {
  return (
    <motion.span
      className="animated-amount"
      key={value}
      initial={false}
      animate={{ y: 0 }}
      whileInView={{ y: [8, 0] }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {value}
    </motion.span>
  );
}

export function WordReveal({ children }: { children: ReactNode }) {
  let index = 0;
  function words(node: ReactNode): ReactNode {
    return Children.map(node, (child) => {
      if (typeof child === "string")
        return child.split(/(\s+)/).map((word, i) =>
          /^\s+$/.test(word) ? (
            word
          ) : (
            <span className="word-mask" key={i}>
              <span
                className="word-reveal"
                style={{ "--word-index": index++ } as CSSProperties}
              >
                {word}
              </span>
            </span>
          ),
        );
      if (
        isValidElement<{ children?: ReactNode }>(child) &&
        child.props.children
      )
        return cloneElement(child, { children: words(child.props.children) });
      return child;
    });
  }
  return <>{words(children)}</>;
}
