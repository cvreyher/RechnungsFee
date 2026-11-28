import { useEffect, useState } from "react"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

// Die App schaltet hell/dunkel über das data-theme-Attribut am <html> (useAnsicht.ts), nicht über next-themes
function useDataTheme(): ToasterProps["theme"] {
  const lese = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light")
  const [theme, setTheme] = useState<ToasterProps["theme"]>(lese)
  useEffect(() => {
    const beobachter = new MutationObserver(() => setTheme(lese()))
    beobachter.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
    return () => beobachter.disconnect()
  }, [])
  return theme
}

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useDataTheme()

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
