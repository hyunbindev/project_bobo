"use client";

import * as AvatarPrimitive from "@radix-ui/react-avatar";
import type {ComponentProps} from "react";

export function Avatar({className, ...props}: ComponentProps<typeof AvatarPrimitive.Root>) {
    return <AvatarPrimitive.Root {...props} data-slot="avatar" className={className ? `avatar ${className}` : "avatar"}/>;
}

export function AvatarImage(props: ComponentProps<typeof AvatarPrimitive.Image>) {
    return <AvatarPrimitive.Image {...props} data-slot="avatar-image"/>;
}

export function AvatarFallback(props: ComponentProps<typeof AvatarPrimitive.Fallback>) {
    return <AvatarPrimitive.Fallback {...props} data-slot="avatar-fallback"/>;
}
