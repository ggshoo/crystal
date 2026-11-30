import { ScrollViewStyleReset } from "expo-router/html";
import { type PropsWithChildren } from "react";

/** Web-only root HTML document for Expo Router. */
export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />

        {/* Disable body scrolling on web so the scene stays put; RN ScrollViews
            still scroll their own content. */}
        <ScrollViewStyleReset />
      </head>
      <body>{children}</body>
    </html>
  );
}
