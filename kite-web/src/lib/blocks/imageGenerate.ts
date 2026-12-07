import { z } from "zod";
import { BlockDefinition } from "./types";
import { imageTemplateField } from "./fields";
import { templated } from "../flow/dataSchema";

export const imageGenerate: BlockDefinition = {
  type: "action_image_generate",
  id_prefix: "img",
  title: "Generate Image",
  description:
    "Create custom rank cards, welcome banners, and dynamic images for your messages.",
  icon: "image",
  category: "Utilities",
  credits: 10,
  strict_settings: true,
  run: { kind: "custom" },
  fields: [
    imageTemplateField,
    {
      name: "image_variables",
      schema: templated(
        z.string().optional(),
        'The values of the template as JSON, like {"username": "{{user.display_name}}"}. Kite placeholders in the template, like {{user.username}}, are filled in without being set here.'
      ).optional(),
    },
  ],
  result: {
    schema: z
      .object({
        url: z
          .string()
          .describe(
            "The image's attachment:// URL. Use it as the image of an embed or media gallery, or in the content of a message to attach it."
          ),
        attachment: z.string().describe("The same as url"),
        filename: z.string().describe("Name of the attached image file"),
        width: z.number().describe("Width of the image in pixels"),
        height: z.number().describe("Height of the image in pixels"),
      })
      .describe("The generated image"),
  },
};
