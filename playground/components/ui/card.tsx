import type { ComponentProps } from "react";

type CardProps = ComponentProps<"div"> & {
    as?: "div" | "section" | "aside";
};

export function Card({as: Element = "div", className, ...props}: CardProps) {
    return (
        <Element
            {...props}
            data-slot="card"
            className={className ? `section-card ${className}` : "section-card"}
        />
    );
}

export function CardHeader(props: ComponentProps<"div">) {
    return <div {...props} data-slot="card-header"/>;
}

export function CardTitle({as: Heading = "h2", ...props}: ComponentProps<"h2"> & {
    as?: "h1" | "h2" | "h3";
}) {
    return <Heading {...props} data-slot="card-title"/>;
}

export function CardContent(props: ComponentProps<"div">) {
    return <div {...props} data-slot="card-content"/>;
}
