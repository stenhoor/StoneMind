// KataGo's metadata inputs for the human network (cpp/neuralnet/sgfmetadata.cpp): for each profile name, the profile
// SGFMetadata::getProfile makes and the 192 inputs SGFMetadata::fillMetadataRow fills from it, as goldens for the port.
// Built against KataGo's source by scripts/capture-human-goldens.mjs; not part of any package build.
//
// Reads one profile name per line on stdin; writes one JSON line per name on stdout: the name and either the error
// getProfile throws, or whether the profile is set (an empty name, "_" or "\"\"" gives one that isn't) and, when it
// is, the rows for each player to move (B, W) on each board area (19x19, 13x13, 9x9 and 7x11).
#include "neuralnet/sgfmetadata.h"
#include "core/global.h"
#include "external/nlohmann_json/json.hpp"
#include <iostream>
#include <string>

using json = nlohmann::json;
using namespace std;

int main() {
  string name;
  while(getline(cin, name)) {
    json out;
    out["profile"] = name;
    SGFMetadata meta;
    try {
      meta = SGFMetadata::getProfile(name);
    }
    catch(const StringError& e) {
      out["error"] = e.what();
      cout << out.dump() << endl;
      continue;
    }
    out["initialized"] = meta.initialized;
    if(meta.initialized) {
      json rows = json::array();
      for(Player pla : {P_BLACK, P_WHITE}) {
        for(int area : {361, 169, 81, 77}) {
          float row[SGFMetadata::METADATA_INPUT_NUM_CHANNELS];
          SGFMetadata::fillMetadataRow(&meta, row, pla, area);
          json values = json::array();
          // Each float as the double it converts to exactly, so the port can compare float for float.
          for(int i = 0; i < SGFMetadata::METADATA_INPUT_NUM_CHANNELS; i++) values.push_back((double)row[i]);
          rows.push_back({{"player", pla == P_BLACK ? "B" : "W"}, {"boardArea", area}, {"row", values}});
        }
      }
      out["rows"] = rows;
    }
    cout << out.dump() << endl;
  }
  return 0;
}
