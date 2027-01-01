export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center px-6 text-center">
      <div><h1 className="text-3xl font-semibold">Page not found</h1><p className="mt-3 text-muted-foreground">The address may have changed.</p>
        {/* A plain link, so it also works on customer domains. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="mt-6 inline-block underline underline-offset-4">Go to the homepage</a></div>
    </main>
  );
}
