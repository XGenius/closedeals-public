import { useEffect } from "react";

export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    const previousTitle = document.title;
    const descriptionElement = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = descriptionElement?.getAttribute("content") ?? null;

    document.title = title;
    if (descriptionElement) {
      descriptionElement.setAttribute("content", description);
    }

    return () => {
      document.title = previousTitle;
      if (descriptionElement && previousDescription !== null) {
        descriptionElement.setAttribute("content", previousDescription);
      }
    };
  }, [title, description]);
}
