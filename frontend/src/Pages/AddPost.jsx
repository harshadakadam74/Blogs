import { Container, PostForm } from "../Components";
import { SquarePen } from "lucide-react";

const AddPost = () => {
  return (
    <div className="min-h-screen bg-[var(--paper)] px-4 py-8 sm:py-12">
      <Container>
        <div className="mx-auto max-w-7xl">
          <header className="mx-auto mb-8 max-w-7xl border-b border-[var(--ink)] px-4 pb-6">
            <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">
              <SquarePen size={15} /> The writing room
            </p>
            <h1 className="mt-3 editorial-title text-5xl font-semibold leading-none sm:text-6xl">Create your story.</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--ink-muted)]">
              A quiet space to shape your ideas, preview your story and publish when it is ready.
            </p>
          </header>
          <PostForm />
        </div>
      </Container>
    </div>
  );
};

export default AddPost;