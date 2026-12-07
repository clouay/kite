import { useImageTemplates } from "@/lib/hooks/api";
import { Button } from "@/components/ui/button";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import AutoAnimate from "@/components/common/AutoAnimate";
import AppEmptyPlaceholder from "@/components/app/AppEmptyPlaceholder";
import SearchableList, { ListActions } from "@/components/app/SearchableList";
import ImageListEntry from "./ImageListEntry";
import ImageCreateDialog from "./ImageCreateDialog";
import { ImageIcon } from "lucide-react";
import { ImageTemplate } from "@/lib/types/wire.gen";

const SKELETON_ROWS = [
  { title: "w-36", desc: "w-64" },
  { title: "w-44", desc: "w-48" },
  { title: "w-32", desc: "w-72" },
];

function ImageListSkeleton() {
  return (
    <>
      <span className="sr-only" role="status">
        Loading image templates...
      </span>
      <div
        aria-busy="true"
        aria-hidden="true"
        inert
        className="flex flex-col space-y-5"
      >
        {/* Toolbar matching SearchableList action button */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="md:ml-auto">
            <Skeleton className="h-10 w-full md:w-44 rounded-md motion-reduce:animate-none" />
          </div>
        </div>

        {/* Cards matching ImageListEntry */}
        {SKELETON_ROWS.map((row, idx) => (
          <Card key={idx} className="relative">
            <div className="px-6 pt-4 sm:absolute sm:top-0 sm:right-0 sm:pt-3 sm:pr-4">
              <div className="flex items-center space-x-2">
                <Skeleton className="h-5 w-5 rounded-full motion-reduce:animate-none" />
                <Skeleton className="h-4 w-32 motion-reduce:animate-none" />
              </div>
            </div>
            <CardHeader className="pt-3 sm:pt-6 sm:pr-48 space-y-2">
              <div className="flex items-center space-x-2">
                <Skeleton className="h-5 w-5 rounded motion-reduce:animate-none" />
                <Skeleton
                  className={`h-5 ${row.title} max-w-full motion-reduce:animate-none`}
                />
                <Skeleton className="h-5 w-20 rounded-full motion-reduce:animate-none" />
              </div>
              <Skeleton
                className={`h-4 ${row.desc} max-w-full motion-reduce:animate-none`}
              />
            </CardHeader>
            <CardFooter className="flex space-x-3">
              <Skeleton className="h-9 w-20 rounded-md motion-reduce:animate-none" />
              <Skeleton className="h-9 w-9 rounded-md motion-reduce:animate-none" />
            </CardFooter>
          </Card>
        ))}
      </div>
    </>
  );
}

export default function ImageList() {
  const templates = useImageTemplates();

  const actions = (
    <ImageCreateDialog>
      <Button>Create image template</Button>
    </ImageCreateDialog>
  );

  return (
    <AutoAnimate className="flex flex-col md:flex-1 space-y-5">
      {!templates ? (
        <ImageListSkeleton />
      ) : templates.length === 0 ? (
        <AppEmptyPlaceholder
          icon={ImageIcon}
          title="No image templates yet"
          description="Design rank cards, welcomers, leaderboards, or custom banners with dynamic bot data."
          action={<ListActions>{actions}</ListActions>}
        />
      ) : (
        <SearchableList<ImageTemplate>
          items={templates.filter((t): t is ImageTemplate => !!t)}
          fields={(t: ImageTemplate) => [t.name, t.description || ""]}
          renderItem={(t: ImageTemplate) => (
            <ImageListEntry template={t} key={t.id} />
          )}
          placeholder="Search image templates"
          actions={actions}
        />
      )}
    </AutoAnimate>
  );
}
