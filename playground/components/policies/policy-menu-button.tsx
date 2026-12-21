"use client";

import {FileText, X} from "lucide-react";
import {useRef, useState} from "react";
import {PrivacyDocument} from "./privacy-document";
import {TermsDocument} from "./terms-document";
import styles from "./policies.module.css";

export function PolicyMenuButton() {
    const dialog = useRef<HTMLDialogElement>(null);
    const [page, setPage] = useState<"terms" | "privacy">("terms");

    function showPage(next: "terms" | "privacy") {
        setPage(next);
        if (dialog.current) dialog.current.scrollTop = 0;
    }

    return (
        <>
            <button type="button" className="queue-toggle" title="이용약관 및 개인정보처리방침"
                    aria-label="이용약관 및 개인정보처리방침" aria-haspopup="dialog"
                    onClick={() => dialog.current?.showModal()}>
                <FileText size={20} aria-hidden="true"/>
            </button>
            <dialog ref={dialog} className={styles.dialog} aria-label="BOBO Playground 정책">
                <div className={styles.toolbar}>
                    <div role="group" aria-label="정책 문서 선택">
                        <button type="button" aria-pressed={page === "terms"} onClick={() => showPage("terms")}>이용약관</button>
                        <button type="button" aria-pressed={page === "privacy"} onClick={() => showPage("privacy")}>개인정보처리방침</button>
                    </div>
                    <button type="button" aria-label="정책 문서 닫기" onClick={() => dialog.current?.close()}>
                        <X size={18} aria-hidden="true"/>
                    </button>
                </div>
                <div className={styles.document}>
                    {page === "terms" ? <TermsDocument/> : <PrivacyDocument/>}
                </div>
            </dialog>
        </>
    );
}
