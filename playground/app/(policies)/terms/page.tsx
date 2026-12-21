import Link from "next/link";
import {TermsDocument} from "@/components/policies/terms-document";

export const metadata = {title: "이용약관 · BOBO Playground"};

export default function TermsPage() {
    return <TermsDocument privacyLink={<Link href="/privacy">개인정보처리방침</Link>}/>;
}
