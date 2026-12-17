import { Lesson } from "@/utils/types";
import { VideoPlayer } from "@/components/course/VideoPlayer";
import { PdfViewer } from "@/components/course/PdfViewer";
import { TextLesson } from "@/components/course/TextLesson";
import Page404 from "@/app/not-found";

type LessonContentProps = {
  lesson: Lesson;
  moduleId: string;
};

export const LessonContent = ({ lesson, moduleId }: LessonContentProps) => {
  let content: React.ReactNode;

  switch (lesson.type) {
    case "video":
      content = <VideoPlayer lesson={lesson} />;
      break;
    case "pdf":
      content = (
        <PdfViewer
          src={`/course/${moduleId}/${lesson.id}/pdf`}
          title={lesson.title}
          reloadable
        />
      );
      break;
    case "text":
      content = <TextLesson lesson={lesson} />;
      break;
    default:
      content = <Page404 />;
      break;
  }

  return <div className="relative flex w-full justify-center">{content}</div>;
};
