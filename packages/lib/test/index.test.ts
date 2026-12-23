import { describe, expect, it } from "vitest";

import {
  convertUrlToEmbedUrl,
  getDailyMotionEmbedFromId,
  getDailyMotionEmbedUrlFromId,
  getDailyMotionIdFromUrl,
  getEdPuzzleEmbedUrlFromId,
  getEdPuzzleIdFromUrl,
  getLoomEmbedUrlFromId,
  getLoomIdFromUrl,
  getVimeoEmbedUrlFromId,
  getVimeoHashFromUrl,
  getVimeoIdFromUrl,
  getWistiaEmbedUrlFromId,
  getWistiaIdFromUrl,
  getYouTubeEmbedUrlFromId,
  getYouTubeIdFromUrl,
  isValidUrl,
} from "../src";

describe("convertUrlToEmbedUrl", () => {
  it("is defined", () => {
    expect(convertUrlToEmbedUrl.name).toEqual("convertUrlToEmbedUrl");
  });

  it("generic", () => {
    const urlPatterns = [
      "https://apple.com",
      "https://open.spotify.com",
      "https://www.anotherdomainname.com?with=GETPARAMS#andAFragment",
    ];

    for (let i = 0; i < urlPatterns.length; i++) {
      const url = urlPatterns[i];
      expect(isValidUrl(url)).toEqual(true);
    }

    const urlIgnorePatterns = ["notaurl"];
    for (let i = 0; i < urlIgnorePatterns.length; i++) {
      const url = urlIgnorePatterns[i];
      expect(isValidUrl(url)).not.toEqual(true);
    }
  });

  it("spotify", () => {
    expect(
      convertUrlToEmbedUrl("spotify:album:1DFixLWuPkv3KT3TnV35m3"),
    ).toEqual("https://open.spotify.com/embed/album/1DFixLWuPkv3KT3TnV35m3");
    expect(
      convertUrlToEmbedUrl("spotify:track:1w4etUoKfql47wtTFq031f"),
    ).toEqual("https://open.spotify.com/embed/track/1w4etUoKfql47wtTFq031f");
    expect(
      convertUrlToEmbedUrl(
        "https://open.spotify.com/album/4RuzGKLG99XctuBMBkFFOC",
      ),
    ).toEqual("https://open.spotify.com/embed/album/4RuzGKLG99XctuBMBkFFOC");
    expect(
      convertUrlToEmbedUrl("open.spotify.com/album/4RuzGKLG99XctuBMBkFFOC"),
    ).toEqual("https://open.spotify.com/embed/album/4RuzGKLG99XctuBMBkFFOC");
    expect(
      convertUrlToEmbedUrl(
        "https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs?si=_AayG1M6SkiRSomgoM_Vxg",
      ),
    ).toEqual("https://open.spotify.com/embed/track/7Ca8EuTCyU3pjJR4TNOXqs");
  });

  it("dailymotion", () => {
    expect(
      convertUrlToEmbedUrl("https://www.dailymotion.com/video/x7znrd0"),
    ).toEqual("https://www.dailymotion.com/embed/video/x7znrd0");
    expect(
      convertUrlToEmbedUrl("http://dailymotion.com/video/x7znrd0"),
    ).toEqual("https://www.dailymotion.com/embed/video/x7znrd0");
    expect(convertUrlToEmbedUrl("dailymotion.com/video/x7znrd0")).toEqual(
      "https://www.dailymotion.com/embed/video/x7znrd0",
    );

    expect(getDailyMotionIdFromUrl("dailymotion.com/video/x7znrd0")).toEqual(
      "x7znrd0",
    );

    expect(getDailyMotionEmbedUrlFromId("x7znrd0")).toEqual(
      "https://www.dailymotion.com/embed/video/x7znrd0",
    );

    // oxlint-disable-next-line typescript/no-deprecated -- keeps the deprecated alias covered
    expect(getDailyMotionEmbedFromId("x7znrd0")).toEqual(
      "https://www.dailymotion.com/embed/video/x7znrd0",
    );
  });

  it("vimeo", () => {
    expect(convertUrlToEmbedUrl("https://vimeo.com/134668506")).toEqual(
      "https://player.vimeo.com/video/134668506",
    );
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/channels/staffpicks/134668506"),
    ).toEqual("https://player.vimeo.com/video/134668506");
    expect(
      convertUrlToEmbedUrl("vimeo.com/channels/staffpicks/134668506"),
    ).toEqual("https://player.vimeo.com/video/134668506");

    expect(
      getVimeoIdFromUrl("vimeo.com/channels/staffpicks/134668506"),
    ).toEqual("134668506");

    expect(getVimeoEmbedUrlFromId("134668506")).toEqual(
      "https://player.vimeo.com/video/134668506",
    );
  });

  it("vimeo keeps the privacy hash of an unlisted video", () => {
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/123456789/0a1b2c3d4e?share=copy"),
    ).toEqual("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/123456789/0a1b2c3d4e"),
    ).toEqual("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");
    expect(
      convertUrlToEmbedUrl(
        "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e",
      ),
    ).toEqual("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");
    expect(
      convertUrlToEmbedUrl(
        "https://player.vimeo.com/video/123456789?autoplay=1&h=0a1b2c3d4e#t=30s",
      ),
    ).toEqual("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/123456789/0a1b2c3d4e\n"),
    ).toEqual("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");

    expect(getVimeoIdFromUrl("https://vimeo.com/123456789/0a1b2c3d4e")).toEqual(
      "123456789",
    );
    expect(
      getVimeoHashFromUrl("https://vimeo.com/123456789/0a1b2c3d4e"),
    ).toEqual("0a1b2c3d4e");
    expect(getVimeoEmbedUrlFromId("123456789", "0a1b2c3d4e")).toEqual(
      "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e",
    );
  });

  it("vimeo reads no hash where the URL carries none", () => {
    expect(getVimeoHashFromUrl("https://vimeo.com/134668506")).toEqual("");
    expect(
      getVimeoHashFromUrl("https://vimeo.com/1346685060a1b2c3d4e"),
    ).toEqual("");
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/134668506/settings"),
    ).toEqual("https://player.vimeo.com/video/134668506");
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/134668506/0a1b2c3d4e/settings"),
    ).toEqual("https://player.vimeo.com/video/134668506");
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/134668506#h=0a1b2c3d4e"),
    ).toEqual("https://player.vimeo.com/video/134668506");
    expect(
      convertUrlToEmbedUrl("https://vimeo.com/134668506?h=%22%3E%3Cscript%3E"),
    ).toEqual("https://player.vimeo.com/video/134668506");
    expect(
      getVimeoHashFromUrl("https://vimeo.example.com/123456789/0a1b2c3d4e"),
    ).toEqual("");
  });

  it("youtube", () => {
    expect(
      convertUrlToEmbedUrl("https://www.youtube.com/watch?v=FTQbiNvZqaY"),
    ).toEqual("https://www.youtube.com/embed/FTQbiNvZqaY");

    expect(convertUrlToEmbedUrl("https://youtu.be/FTQbiNvZqaY")).toEqual(
      "https://www.youtube.com/embed/FTQbiNvZqaY",
    );

    expect(convertUrlToEmbedUrl("youtu.be/FTQbiNvZqaY")).toEqual(
      "https://www.youtube.com/embed/FTQbiNvZqaY",
    );

    expect(getYouTubeIdFromUrl("youtu.be/FTQbiNvZqaY")).toEqual("FTQbiNvZqaY");

    expect(getYouTubeEmbedUrlFromId("FTQbiNvZqaY")).toEqual(
      "https://www.youtube.com/embed/FTQbiNvZqaY",
    );
  });

  it("loom", () => {
    const loomId = "e883f70b219a49f6ba7fbeac71a72604";
    const expectedEmbeddableUrl = `https://www.loom.com/embed/${loomId}`;
    expect(
      convertUrlToEmbedUrl(
        "https://www.loom.com/share/e883f70b219a49f6ba7fbeac71a72604",
      ),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl(
        "https://loom.com/share/e883f70b219a49f6ba7fbeac71a72604",
      ),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl("loom.com/share/e883f70b219a49f6ba7fbeac71a72604"),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      getLoomIdFromUrl("loom.com/share/e883f70b219a49f6ba7fbeac71a72604"),
    ).toEqual(loomId);

    expect(getLoomEmbedUrlFromId(loomId)).toEqual(expectedEmbeddableUrl);
  });

  it("edpuzzle", () => {
    const edPuzzleId = "606b413369971e424ec6021e";
    const expectedEmbeddableUrl = `https://edpuzzle.com/embed/media/${edPuzzleId}`;

    expect(
      convertUrlToEmbedUrl(
        "https://edpuzzle.com/media/606b413369971e424ec6021e",
      ),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl(
        "https://www.edpuzzle.com/media/606b413369971e424ec6021e",
      ),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl("edpuzzle.com/media/606b413369971e424ec6021e"),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      getEdPuzzleIdFromUrl("edpuzzle.com/media/606b413369971e424ec6021e"),
    ).toEqual(edPuzzleId);

    expect(getEdPuzzleEmbedUrlFromId(edPuzzleId)).toEqual(
      expectedEmbeddableUrl,
    );
  });

  it("wistia", () => {
    const wistiaId = "26sk4lmiix";
    const expectedEmbeddableUrl = `https://fast.wistia.net/embed/iframe/${wistiaId}`;

    expect(
      convertUrlToEmbedUrl("https://support.wistia.com/medias/26sk4lmiix"),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl("https://support.wistia.com/embed/26sk4lmiix"),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl("https://acme.wistia.com/medias/26sk4lmiix"),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl("https://fast.wistia.com/embed/iframe/26sk4lmiix"),
    ).toEqual(expectedEmbeddableUrl);

    expect(convertUrlToEmbedUrl(expectedEmbeddableUrl)).toEqual(
      expectedEmbeddableUrl,
    );

    expect(
      convertUrlToEmbedUrl("https://support.wi.st/medias/26sk4lmiix"),
    ).toEqual(expectedEmbeddableUrl);

    expect(
      convertUrlToEmbedUrl("https://support.wi.st/embed/26sk4lmiix"),
    ).toEqual(expectedEmbeddableUrl);

    expect(getWistiaIdFromUrl("support.wistia.com/embed/26sk4lmiix")).toEqual(
      wistiaId,
    );

    expect(
      getWistiaIdFromUrl("https://support.wi.st/medias/26sk4lmiix"),
    ).toEqual(wistiaId);

    expect(getWistiaEmbedUrlFromId(wistiaId)).toEqual(expectedEmbeddableUrl);
  });
});
