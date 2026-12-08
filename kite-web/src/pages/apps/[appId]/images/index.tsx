import AppLayout from "@/components/app/AppLayout";
import { getAppShellLayout } from "@/components/app/AppShell";
import ImageBetaBanner from "@/components/image/beta/ImageBetaBanner";
import ImageList from "@/components/image/ImageList";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import env from "@/lib/env/client";
import { IMAGE_EDITOR_BETA } from "@/lib/image/beta";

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
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-lg font-semibold md:text-2xl">
              Image templates
            </h1>
            {IMAGE_EDITOR_BETA && (
              <Badge variant="secondary" className="font-normal">
                Beta
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            Create image templates that can be rendered with data from commands,
            events, and flows.{" "}
            <a
              href={`${env.NEXT_PUBLIC_DOCS_LINK}/image-generation/basics/overview`}
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Learn more
            </a>
          </p>
        </div>

        <ImageBetaBanner />
      </div>
      <Separator className="my-8" />
      <ImageList />
    </AppLayout>
  );
}

AppImagesPage.getLayout = getAppShellLayout;
