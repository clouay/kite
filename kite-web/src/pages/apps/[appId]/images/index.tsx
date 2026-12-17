import AppLayout from "@/components/app/AppLayout";
import { getAppShellLayout } from "@/components/app/AppShell";
import ImageList from "@/components/image/ImageList";
import { Separator } from "@/components/ui/separator";
import env from "@/lib/env/client";

const breadcrumbs = [
  {
    label: "Image templates",
  },
];

export default function AppImagesPage() {
  return (
    <AppLayout title="Image templates" breadcrumbs={breadcrumbs}>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-semibold md:text-2xl mb-1">
            Image templates
          </h1>
          <p className="text-muted-foreground text-sm">
            Create image templates that can be rendered with data from commands,
            events, and flows.{" "}
            <a
              href={`${env.NEXT_PUBLIC_DOCS_LINK}/guides/image-templates`}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Learn more
            </a>
          </p>
        </div>
      </div>
      <Separator className="my-8" />
      <ImageList />
    </AppLayout>
  );
}

AppImagesPage.getLayout = getAppShellLayout;
