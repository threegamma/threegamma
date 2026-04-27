import {
  Button,
  GameShell,
  LoadingOverlay,
  useAction,
  useGameState,
  usePlatform,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type { BiggestAHAction, BiggestAHClientState, Post } from "../state";
import { useBiggestAHStore } from "./store";

const TUTORIAL_HINTS = [
  { id: "tutorial-posts", hint: "Read both posts and decide who's the bigger asshole." },
  { id: "tutorial-vote", hint: "Tap a post to read more, then vote for the bigger AH!" },
];

function PostCard({
  post,
  isSelected,
  percentage,
  showResults,
  onVote,
  onExpand,
}: {
  post: Post;
  isSelected: boolean;
  percentage: number | null;
  showResults: boolean;
  onVote: () => void;
  onExpand: () => void;
}) {
  return (
    <motion.div
      className={`flex flex-col rounded-xl border-2 overflow-hidden shrink-0 ${
        isSelected ? "border-game-accent bg-game-accent/10" : "border-game-border bg-game-surface"
      }`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <button
        type="button"
        className="px-3 py-2 text-left cursor-pointer active:bg-game-surface-alt/50 transition-colors"
        onClick={onExpand}
      >
        <h3 className="font-semibold text-game-text text-sm mb-0.5">{post.title}</h3>
        <p className="text-xs text-game-text-muted leading-relaxed line-clamp-2">{post.body}</p>
      </button>

      <div className="px-3 pb-2 pt-0">
        {showResults ? (
          <div className="flex flex-col gap-1.5">
            <div className="h-2 bg-game-surface-alt rounded-full overflow-hidden">
              <motion.div
                className={`h-full ${isSelected ? "bg-game-accent" : "bg-game-primary"}`}
                initial={{ width: 0 }}
                animate={{ width: `${percentage ?? 0}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
            <div className="flex justify-between items-center">
              <span className="text-lg font-bold text-game-text">{percentage?.toFixed(0)}%</span>
              {isSelected && (
                <span className="text-xs font-medium text-game-accent">Your vote</span>
              )}
            </div>
          </div>
        ) : (
          <Button onClick={onVote} size="sm" className="w-full">
            Vote
          </Button>
        )}
      </div>
    </motion.div>
  );
}

function VotingResults({ totalVotes }: { totalVotes: number }) {
  return (
    <motion.div
      className="text-center py-1"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3 }}
    >
      <p className="text-sm text-game-text-muted">
        {totalVotes} {totalVotes === 1 ? "vote" : "votes"} total
      </p>
    </motion.div>
  );
}

function PostDetailOverlay({ post, onClose }: { post: Post; onClose: () => void }) {
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-game-background/60"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="bg-game-background rounded-xl shadow-xl mx-3 w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex-1 overflow-y-auto p-4">
            <h3 className="font-semibold text-game-text text-base mb-3">{post.title}</h3>
            <p className="text-sm text-game-text-muted leading-relaxed whitespace-pre-wrap">
              {post.body}
            </p>
          </div>
          <div className="p-3 border-t border-game-border">
            <Button onClick={onClose} className="w-full">
              Close
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function CommentDialog({
  chosenTitle,
  onSubmit,
  onSkip,
}: {
  chosenTitle: string;
  onSubmit: (text: string) => void;
  onSkip: () => void;
}) {
  const [explanation, setExplanation] = React.useState("");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-game-background/60"
      onClick={onSkip}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 400, damping: 35 }}
        className="bg-game-background rounded-t-xl shadow-xl w-full max-w-lg flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pt-4 pb-2">
          <h3 className="text-sm font-semibold text-game-text mb-1">Leave a comment</h3>
          <p className="text-xs text-game-text-muted">
            Explain your vote — it'll be posted on this thread.
          </p>
        </div>

        <div className="px-4 pb-2">
          <div className="rounded-lg bg-game-primary/10 px-3 py-2 mb-3">
            <span className="text-xs text-game-text-muted">Chose: </span>
            <span className="text-xs font-medium text-game-text">{chosenTitle}</span>
          </div>

          <textarea
            placeholder="Why did you choose this one?"
            value={explanation}
            onChange={(e) => setExplanation(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 text-sm rounded-lg border border-game-border bg-game-surface text-game-text placeholder:text-game-text-muted/50 resize-none"
          />
        </div>

        <div className="px-4 pb-4 flex gap-2">
          <Button variant="secondary" onClick={onSkip} className="flex-1" size="sm">
            Skip
          </Button>
          <Button
            onClick={() => onSubmit(explanation.trim())}
            disabled={!explanation.trim()}
            className="flex-1"
            size="sm"
          >
            Comment
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function SubmitContentForm({
  onSubmit,
  onClose,
}: {
  onSubmit: (data: {
    postA: { title: string; body: string };
    postB: { title: string; body: string };
  }) => void;
  onClose: () => void;
}) {
  const [postATitle, setPostATitle] = React.useState("");
  const [postABody, setPostABody] = React.useState("");
  const [postBTitle, setPostBTitle] = React.useState("");
  const [postBBody, setPostBBody] = React.useState("");

  const isValid = postATitle.trim() && postABody.trim() && postBTitle.trim() && postBBody.trim();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-game-background/60"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="bg-game-background rounded-xl shadow-xl mx-3 w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-game-primary/10 px-4 py-2.5 border-b border-game-border">
          <span className="text-sm font-semibold text-game-text">Submit Your Own</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-game-text-muted uppercase tracking-wide">
              Post A
            </span>
            <input
              type="text"
              placeholder="AITA for..."
              value={postATitle}
              onChange={(e) => setPostATitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-game-border bg-game-surface text-game-text placeholder:text-game-text-muted/50"
            />
            <textarea
              placeholder="Tell the story..."
              value={postABody}
              onChange={(e) => setPostABody(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg border border-game-border bg-game-surface text-game-text placeholder:text-game-text-muted/50 resize-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-game-text-muted uppercase tracking-wide">
              Post B
            </span>
            <input
              type="text"
              placeholder="AITA for..."
              value={postBTitle}
              onChange={(e) => setPostBTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-game-border bg-game-surface text-game-text placeholder:text-game-text-muted/50"
            />
            <textarea
              placeholder="Tell the story..."
              value={postBBody}
              onChange={(e) => setPostBBody(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 text-sm rounded-lg border border-game-border bg-game-surface text-game-text placeholder:text-game-text-muted/50 resize-none"
            />
          </div>
        </div>

        <div className="p-3 border-t border-game-border flex gap-2">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            onClick={() =>
              onSubmit({
                postA: { title: postATitle.trim(), body: postABody.trim() },
                postB: { title: postBTitle.trim(), body: postBBody.trim() },
              })
            }
            disabled={!isValid}
            className="flex-1"
          >
            Submit
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function BiggestAHClient() {
  const { state, viewerId, isComplete } = useGameState<BiggestAHClientState>();
  const sync = useBiggestAHStore((s) => s.sync);
  const storeState = useBiggestAHStore((s) => s.state);
  const isSubmitting = useBiggestAHStore((s) => s.isSubmitting);
  const setSubmitting = useBiggestAHStore((s) => s.setSubmitting);
  const action = useAction<BiggestAHAction>();
  const platform = usePlatform();
  const [expandedPost, setExpandedPost] = React.useState<"postA" | "postB" | null>(null);
  const [showSubmitForm, setShowSubmitForm] = React.useState(false);
  const [showCommentDialog, setShowCommentDialog] = React.useState(false);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [postUrl, setPostUrl] = React.useState<string | null>(null);
  const pendingSubmitRef = React.useRef(false);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  React.useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // After submit_content action returns a key, create the Reddit post —
  // but only if we initiated the submit in this session (pendingSubmitRef).
  React.useEffect(() => {
    if (storeState.submittedContentKey && pendingSubmitRef.current && platform?.createPost) {
      pendingSubmitRef.current = false;
      platform
        .createPost({
          contentKey: storeState.submittedContentKey,
          title: "",
          gameSlug: "biggest-ah",
        })
        .then((result) => {
          setPostUrl(result.postUrl);
        })
        .catch((err) => {
          console.error("Failed to create Reddit post:", err);
        })
        .finally(() => {
          setSubmitting(false);
        });
    }
  }, [storeState.submittedContentKey, platform, setSubmitting]);

  const handleVote = React.useCallback(
    (optionId: string) => {
      void action("vote", { optionId });
      if (platform?.postComment) {
        setShowCommentDialog(true);
      }
    },
    [action, platform],
  );

  const handlePostComment = React.useCallback(
    (text: string) => {
      if (!platform?.postComment || !storeState.playerVote) return;
      setShowCommentDialog(false);

      const chosenPost = storeState.playerVote === "postA" ? storeState.postA : storeState.postB;
      const chosenTitle = chosenPost?.title ?? "Unknown";
      const commentBody = `${text}\n\nChose: ${chosenTitle}`;

      platform
        .postComment({ text: commentBody })
        .then(() => {
          setToastMessage("Comment posted!");
        })
        .catch((err) => {
          console.error("Failed to post comment:", err);
          setToastMessage("Failed to post comment");
        });
    },
    [platform, storeState.playerVote, storeState.postA, storeState.postB],
  );

  const handleSubmitContent = React.useCallback(
    (data: { postA: { title: string; body: string }; postB: { title: string; body: string } }) => {
      setShowSubmitForm(false);
      setSubmitting(true);
      pendingSubmitRef.current = true;
      void action("submit_content", data);
    },
    [action, setSubmitting],
  );

  const showResults = storeState.hasVoted;
  const totalVotes = storeState.totalVotes;
  const canSubmit = platform?.type === "reddit" && platform.createPost;

  const handleCopyPostUrl = React.useCallback(() => {
    if (!postUrl) return;
    void navigator.clipboard.writeText(postUrl).then(() => {
      setToastMessage("Link copied!");
    });
  }, [postUrl]);

  const getPercentage = (optionId: string): number | null => {
    if (!storeState.tallies || totalVotes === 0) return null;
    const count = storeState.tallies[optionId] ?? 0;
    return (count / totalVotes) * 100;
  };

  if (!storeState.postA || !storeState.postB) {
    return (
      <GameShell>
        <div className="flex items-center justify-center h-full">
          <p className="text-game-text-muted">Loading posts...</p>
        </div>
      </GameShell>
    );
  }

  const expandedPostData = expandedPost === "postA" ? storeState.postA : storeState.postB;

  const showSubmitButton = showResults && canSubmit && !postUrl;

  const headerContent = (
    <span className="text-sm font-semibold text-game-contrast">AHole Arena</span>
  );

  return (
    <GameShell headerContent={headerContent}>
      <div className="flex flex-col h-full p-3 gap-2">
        {postUrl ? (
          <button
            type="button"
            onClick={handleCopyPostUrl}
            className="shrink-0 flex items-center justify-center gap-1.5 py-2 active:opacity-80 transition-opacity"
          >
            <span className="text-sm font-semibold text-game-primary">Your post is live!</span>
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="size-4 text-game-primary"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x={9} y={9} width={13} height={13} rx={2} ry={2} />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
          </button>
        ) : showSubmitButton ? (
          <div className="shrink-0 pt-1">
            <Button onClick={() => setShowSubmitForm(true)} className="w-full">
              Submit Your Own
            </Button>
          </div>
        ) : null}

        <div
          id="tutorial-posts"
          className="flex-1 flex flex-col gap-2 min-h-0 overflow-y-auto pb-1"
        >
          <PostCard
            post={storeState.postA}
            isSelected={storeState.playerVote === "postA"}
            percentage={getPercentage("postA")}
            showResults={showResults}
            onVote={() => handleVote("postA")}
            onExpand={() => setExpandedPost("postA")}
          />

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex-1 h-px bg-game-border" />
            <span className="text-xs font-semibold text-game-text-muted">VS</span>
            <div className="flex-1 h-px bg-game-border" />
          </div>

          <PostCard
            post={storeState.postB}
            isSelected={storeState.playerVote === "postB"}
            percentage={getPercentage("postB")}
            showResults={showResults}
            onVote={() => handleVote("postB")}
            onExpand={() => setExpandedPost("postB")}
          />
        </div>

        {showResults && <VotingResults totalVotes={totalVotes} />}
      </div>

      {expandedPost && expandedPostData && (
        <PostDetailOverlay post={expandedPostData} onClose={() => setExpandedPost(null)} />
      )}

      <AnimatePresence>
        {showSubmitForm && (
          <SubmitContentForm
            onSubmit={handleSubmitContent}
            onClose={() => setShowSubmitForm(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCommentDialog && storeState.playerVote && (
          <CommentDialog
            chosenTitle={
              (storeState.playerVote === "postA" ? storeState.postA : storeState.postB)?.title ?? ""
            }
            onSubmit={handlePostComment}
            onSkip={() => setShowCommentDialog(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-game-primary text-game-contrast text-sm font-medium shadow-lg"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      <LoadingOverlay visible={isSubmitting} message="Creating your post..." />
    </GameShell>
  );
}

export default BiggestAHClient;
