'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  AlertCircleIcon,
  SparklesIcon,
  LockIcon,
} from '@hugeicons/core-free-icons';
import { gsap, useGSAP, GSAP_EASE, MOTION_QUERY } from '@/src/lib/gsap';
import { createArchivalRequestAction } from '../actions/gapActions';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  isAuthenticated: boolean;
};

export default function CreateRequestModal({
  isOpen,
  onClose,
  onSuccess,
  isAuthenticated,
}: Props) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  // GSAP modal entrance
  useGSAP(
    () => {
      if (!isOpen) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (overlayRef.current) {
          gsap.fromTo(
            overlayRef.current,
            { opacity: 0 },
            { opacity: 1, duration: 0.2, ease: 'power2.out' }
          );
        }
        if (dialogRef.current) {
          gsap.fromTo(
            dialogRef.current,
            { y: 14, scale: 0.985, opacity: 0 },
            {
              y: 0,
              scale: 1,
              opacity: 1,
              duration: 0.28,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }
      });
    },
    { scope: overlayRef, dependencies: [isOpen] }
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setError('You must be signed in to submit a request.');
      return;
    }

    if (!title.trim() || title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await createArchivalRequestAction({
        title,
        description,
      });

      if (!res.success) {
        setError(res.error || 'Failed to submit request.');
      } else {
        setTitle('');
        setDescription('');
        onSuccess();
        onClose();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-request-title"
      onClick={() => {
        if (!loading) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/35 backdrop-blur-xs"
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-lg rounded-xl border border-border bg-card p-6 sm:p-7 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-border">
          <div>
            <p className="text-[11px] font-mono text-muted-foreground mb-1">
              New Archival Gap
            </p>
            <h3
              id="create-request-title"
              className="text-xl font-heading font-normal text-foreground"
            >
              Post Archival Request
            </h3>
            <p className="text-xs font-sans text-muted-foreground mt-1">
              Request primary sources or under-documented historical topics for verified historians to review.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!loading) onClose();
            }}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </div>

        {/* Unauthenticated Gate */}
        {!isAuthenticated && (
          <div className="mt-4 p-3.5 rounded-lg bg-background border border-primary/25 text-xs font-sans flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-foreground">
              <HugeiconsIcon icon={LockIcon} size={14} className="text-primary shrink-0" />
              <span>Sign in required to publish requests.</span>
            </span>
            <Link
              href="/login"
              className="shrink-0 font-medium text-primary hover:underline"
            >
              Sign in
            </Link>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs font-sans leading-relaxed flex items-start gap-2">
            <HugeiconsIcon icon={AlertCircleIcon} size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="request-title-input"
              className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Request Title / Question <span className="text-primary">*</span>
            </label>
            <input
              id="request-title-input"
              type="text"
              required
              disabled={!isAuthenticated || loading}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 19th-Century Trade Routes between Panay and Mindoro"
              className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm font-sans text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/60 transition-colors disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="request-description-input"
              className="block text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-1.5"
            >
              Details & Context <span className="text-muted-foreground/70 normal-case">(Optional)</span>
            </label>
            <textarea
              id="request-description-input"
              rows={4}
              disabled={!isAuthenticated || loading}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide background, time periods, locations, or why this archival gap matters..."
              className="w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm font-sans text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/60 transition-colors resize-none disabled:opacity-60"
            />
          </div>

          <div className="pt-1 text-xs font-sans text-muted-foreground flex items-center gap-2">
            <HugeiconsIcon icon={SparklesIcon} size={14} className="text-primary shrink-0" />
            <span>Istifsar AI automatically classifies Era, Geography, and Subject tags.</span>
          </div>

          {/* Actions */}
          <div className="mt-6 flex items-center justify-end gap-2.5 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="h-9 px-4 rounded-lg text-xs font-sans font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isAuthenticated || loading}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-sans font-medium hover:bg-foreground transition-colors flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Classifying & Posting...</span>
                </>
              ) : (
                <span>Publish Request</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
