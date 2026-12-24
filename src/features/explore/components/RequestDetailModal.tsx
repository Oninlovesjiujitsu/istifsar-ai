'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Cancel01Icon,
  ArrowUp01Icon,
  Comment01Icon,
  LockIcon,
} from '@hugeicons/core-free-icons';
import { gsap, useGSAP, GSAP_EASE, MOTION_QUERY } from '@/src/lib/gsap';
import { addCommentAction, fetchCommentsAction, toggleUpvoteAction } from '../actions/gapActions';

export type RequestDetailItem = {
  id: string;
  title: string | null;
  query_text: string;
  description: string | null;
  status: string;
  era: string | null;
  geography: string | null;
  subject: string | null;
  upvote_count: number;
  created_at: string;
  user_id: string | null;
  author?: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    role?: string;
  } | null;
  hasUpvoted?: boolean;
};

type CommentItem = {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  profiles?: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    role?: string;
  } | null;
};

type Props = {
  request: RequestDetailItem | null;
  isOpen: boolean;
  onClose: () => void;
  isAuthenticated: boolean;
  onUpvoteToggle?: (gapId: string, newUpvoted: boolean) => void;
  onCommentAdded?: (gapId: string) => void;
};

function getStatusClasses(status: string): string {
  if (status === 'resolved') {
    return 'bg-sage/15 text-sage border border-sage/30';
  }
  if (status === 'investigating') {
    return 'bg-amber-700/10 text-amber-800 border border-amber-700/25';
  }
  return 'bg-primary/10 text-primary border border-primary/20';
}

type DialogProps = {
  request: RequestDetailItem;
  onClose: () => void;
  isAuthenticated: boolean;
  onUpvoteToggle?: (gapId: string, newUpvoted: boolean) => void;
  onCommentAdded?: (gapId: string) => void;
};

function RequestDetailDialog({
  request,
  onClose,
  isAuthenticated,
  onUpvoteToggle,
  onCommentAdded,
}: DialogProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(true);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [upvoted, setUpvoted] = useState(!!request.hasUpvoted);
  const [upvoteCount, setUpvoteCount] = useState(request.upvote_count || 0);
  const [commentError, setCommentError] = useState<string | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Fetch discussion comments when dialog mounts for a given request
  useEffect(() => {
    let active = true;
    fetchCommentsAction(request.id).then((res) => {
      if (!active) return;
      if (res.success) {
        setComments(res.comments as CommentItem[]);
      }
      setLoadingComments(false);
    });
    return () => {
      active = false;
    };
  }, [request.id]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // GSAP modal entrance
  useGSAP(
    () => {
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
    { scope: overlayRef }
  );

  const reloadComments = async (gapId: string) => {
    setLoadingComments(true);
    const res = await fetchCommentsAction(gapId);
    if (res.success) {
      setComments(res.comments as CommentItem[]);
    }
    setLoadingComments(false);
  };

  const handleUpvote = async () => {
    if (!isAuthenticated) return;
    const prevUpvoted = upvoted;
    const prevCount = upvoteCount;

    setUpvoted(!prevUpvoted);
    setUpvoteCount(prevUpvoted ? Math.max(0, prevCount - 1) : prevCount + 1);

    const res = await toggleUpvoteAction(request.id);
    if (!res.success) {
      setUpvoted(prevUpvoted);
      setUpvoteCount(prevCount);
    } else {
      onUpvoteToggle?.(request.id, res.upvoted ?? !prevUpvoted);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setCommentError('You must be signed in to post a comment.');
      return;
    }
    if (!newComment.trim()) return;

    setSubmittingComment(true);
    setCommentError(null);

    const res = await addCommentAction(request.id, newComment);
    if (res.success && res.comment) {
      setNewComment('');
      onCommentAdded?.(request.id);
      reloadComments(request.id);
    } else {
      setCommentError(res.error || 'Failed to post comment.');
    }
    setSubmittingComment(false);
  };

  const displayTitle = request.title || request.query_text;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-request-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/35 backdrop-blur-xs"
    >
      <div
        ref={dialogRef}
        className="relative w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl border border-border bg-card shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 pb-4 border-b border-border bg-background/60">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider ${getStatusClasses(
                  request.status
                )}`}
              >
                {request.status}
              </span>
              {request.era && (
                <span className="rounded-md bg-card px-2 py-0.5 text-[10px] font-mono text-muted-foreground border border-border">
                  {request.era}
                </span>
              )}
              {request.geography && (
                <span className="rounded-md bg-card px-2 py-0.5 text-[10px] font-mono text-muted-foreground border border-border">
                  {request.geography}
                </span>
              )}
              {request.subject && (
                <span className="rounded-md bg-card px-2 py-0.5 text-[10px] font-mono text-muted-foreground border border-border">
                  {request.subject}
                </span>
              )}
            </div>
            <h2
              id="detail-request-title"
              className="text-xl sm:text-2xl font-heading font-normal text-foreground leading-snug"
            >
              {displayTitle}
            </h2>
            {request.author && (
              <p className="text-xs font-sans text-muted-foreground">
                Posted by{' '}
                <span className="font-medium text-foreground">
                  {request.author.display_name}
                </span>{' '}
                <span className="font-mono text-[11px]">(@{request.author.username})</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0 cursor-pointer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto vault-scrollbar p-5 sm:p-6 space-y-5">
          {request.description && (
            <div className="text-sm font-sans text-foreground/85 leading-relaxed bg-background/70 p-4 rounded-lg border border-border/70">
              <p className="whitespace-pre-wrap">{request.description}</p>
            </div>
          )}

          {/* Upvote Signal Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-border bg-background/50">
            <span className="text-xs font-sans text-muted-foreground">
              Signal research priority to verified historians:
            </span>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={handleUpvote}
                aria-pressed={upvoted}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-mono tabular-nums border transition-colors cursor-pointer ${
                  upvoted
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-foreground border-border hover:border-primary/50'
                }`}
              >
                <HugeiconsIcon icon={ArrowUp01Icon} size={14} />
                <span>
                  {upvoted ? 'Upvoted' : 'Upvote'} ({upvoteCount})
                </span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-sans font-medium bg-card text-primary border border-border hover:border-primary/50 transition-colors"
              >
                <HugeiconsIcon icon={LockIcon} size={13} />
                <span>Sign in to upvote ({upvoteCount})</span>
              </Link>
            )}
          </div>

          {/* Commentary / Leads Section */}
          <div className="space-y-3 pt-1">
            <h3 className="text-sm font-heading font-medium text-foreground flex items-center gap-2">
              <HugeiconsIcon icon={Comment01Icon} size={15} className="text-primary" />
              <span>Community Commentary & Leads</span>
              <span className="text-xs font-mono text-muted-foreground tabular-nums">
                ({comments.length})
              </span>
            </h3>

            {loadingComments ? (
              <div className="py-8 text-center text-xs font-mono text-muted-foreground flex items-center justify-center gap-2">
                <svg className="w-4 h-4 animate-spin text-primary" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>Loading discussion...</span>
              </div>
            ) : comments.length > 0 ? (
              <div className="space-y-2.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-lg border border-border/80 bg-background/60 text-xs font-sans space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-muted-foreground">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-foreground">
                          {c.profiles?.display_name || 'Community Contributor'}
                        </span>
                        {c.profiles?.role === 'historian' && (
                          <span className="rounded-md bg-amber-700/10 px-2 py-0.5 text-[9px] font-mono uppercase text-amber-800 border border-amber-700/25">
                            Verified Historian
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono tabular-nums shrink-0">
                        {new Date(c.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <p className="text-foreground/90 leading-relaxed whitespace-pre-wrap">
                      {c.content}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center rounded-lg border border-dashed border-border text-xs font-sans text-muted-foreground">
                No commentary yet. Share a primary source lead or historical perspective below.
              </div>
            )}
          </div>
        </div>

        {/* Comment Form Footer */}
        <div className="p-4 border-t border-border bg-background/60">
          {commentError && (
            <p className="text-xs font-sans text-destructive mb-2">{commentError}</p>
          )}
          {isAuthenticated ? (
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add commentary, archival lead, or citation..."
                disabled={submittingComment}
                className="flex-1 h-9 rounded-lg border border-border bg-card px-3.5 text-xs font-sans text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/60 transition-colors disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={submittingComment || !newComment.trim()}
                className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-sans font-medium hover:bg-foreground transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
              >
                {submittingComment ? 'Sending...' : 'Reply'}
              </button>
            </form>
          ) : (
            <div className="flex items-center justify-between text-xs font-sans text-muted-foreground">
              <span>Sign in to contribute archival leads or commentary.</span>
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RequestDetailModal({
  request,
  isOpen,
  onClose,
  isAuthenticated,
  onUpvoteToggle,
  onCommentAdded,
}: Props) {
  if (!isOpen || !request) return null;

  return (
    <RequestDetailDialog
      key={request.id}
      request={request}
      onClose={onClose}
      isAuthenticated={isAuthenticated}
      onUpvoteToggle={onUpvoteToggle}
      onCommentAdded={onCommentAdded}
    />
  );
}
