// Ghidra headless export for WOF.EXE. Optional script argument: output directory.
// @category WOF

import java.io.File;
import java.io.FileWriter;
import java.util.List;

import ghidra.app.decompiler.DecompInterface;
import ghidra.app.decompiler.DecompileResults;
import ghidra.app.script.GhidraScript;
import ghidra.program.model.address.Address;
import ghidra.program.model.listing.Data;
import ghidra.program.model.listing.Function;
import ghidra.program.model.listing.FunctionIterator;
import ghidra.program.model.listing.Listing;
import ghidra.program.model.mem.MemoryBlock;
import ghidra.program.model.symbol.Reference;
import ghidra.program.model.symbol.ReferenceIterator;
import ghidra.program.model.listing.Instruction;
import ghidra.program.model.listing.InstructionIterator;
import ghidra.program.model.data.TerminatedStringDataType;

public class DumpWOF extends GhidraScript {
    @Override
    public void run() throws Exception {
        String[] args = getScriptArgs();
        File outDir = new File(args.length > 0 ? args[0] : ".");
        dumpStrings(new File(outDir, "strings.txt").getPath());
        dumpFunctions(new File(outDir, "functions.txt").getPath());
        dumpDataFileReferences(new File(outDir, "data-file-refs.txt").getPath());
        dumpInstructionsNearData(new File(outDir, "data-instructions.txt").getPath());
        dumpAllDecompiled(new File(outDir, "all-functions.c").getPath());
        defineAndDumpDatStrings(new File(outDir, "dat-xrefs.txt").getPath());
    }

    private void dumpStrings(String path) throws Exception {
        try (FileWriter w = new FileWriter(path)) {
            Listing listing = currentProgram.getListing();
            for (Data data : listing.getDefinedData(true)) {
                if (data.hasStringValue()) {
                    w.write(String.format("%08x  %s%n", data.getAddress().getOffset(), data.getValue()));
                }
            }
        }
    }

    private void dumpFunctions(String path) throws Exception {
        try (FileWriter w = new FileWriter(path)) {
            FunctionIterator functions = currentProgram.getFunctionManager().getFunctions(true);
            while (functions.hasNext()) {
                Function f = functions.next();
                w.write(String.format("%08x %s%n", f.getEntryPoint().getOffset(), f.getName()));
            }
        }
    }

    private void dumpAllDecompiled(String path) throws Exception {
        DecompInterface decompiler = new DecompInterface();
        decompiler.openProgram(currentProgram);
        try (FileWriter w = new FileWriter(path)) {
            FunctionIterator functions = currentProgram.getFunctionManager().getFunctions(true);
            while (functions.hasNext()) {
                Function f = functions.next();
                DecompileResults r = decompiler.decompileFunction(f, 30, monitor);
                w.write("== " + f.getEntryPoint() + " " + f.getName() + " ==\n");
                if (r != null && r.decompileCompleted()) {
                    w.write(r.getDecompiledFunction().getC());
                } else {
                    w.write("// decompilation incomplete\n");
                }
                w.write("\n");
            }
        } finally {
            decompiler.dispose();
        }
    }

    private void defineAndDumpDatStrings(String path) throws Exception {
        try (FileWriter w = new FileWriter(path)) {
            String[] names = {"WHEELS.DAT", "ANSWERS.DAT", "GIRL.DAT", "CHAMPS.DAT", "CLIST.DAT", "VALUES.DAT"};
            String[] addresses = {"1000:d834", "1000:d83f", "1000:d87f", "1000:d888", "1000:de3f", ""};
            DecompInterface decompiler = new DecompInterface();
            decompiler.openProgram(currentProgram);
            try {
                for (int i = 0; i < names.length; i++) {
                    if (addresses[i].isEmpty()) continue;
                    Address address = currentProgram.getAddressFactory().getAddress(addresses[i]);
                    w.write(names[i] + " @" + address + "\n");
                    try {
                        currentProgram.getListing().clearCodeUnits(address, address.add(names[i].length()), false);
                        currentProgram.getListing().createData(address, new TerminatedStringDataType(), names[i].length() + 1);
                    } catch (Exception ignored) {}
                    ReferenceIterator refs = currentProgram.getReferenceManager().getReferencesTo(address);
                    while (refs.hasNext()) {
                        Reference ref = refs.next();
                        Address from = ref.getFromAddress();
                        Function f = currentProgram.getFunctionManager().getFunctionContaining(from);
                        w.write("  FROM " + from + " " +
                                (f == null ? "NO_FUNCTION" : f.getName() + "@" + f.getEntryPoint()) + "\n");
                        if (f != null) {
                            DecompileResults r = decompiler.decompileFunction(f, 30, monitor);
                            if (r != null && r.decompileCompleted()) {
                                w.write(r.getDecompiledFunction().getC() + "\n");
                            }
                        }
                    }
                }
            } finally {
                decompiler.dispose();
            }
        }
    }

    private void dumpInstructionsNearData(String path) throws Exception {
        try (FileWriter w = new FileWriter(path)) {
            InstructionIterator instructions = currentProgram.getListing().getInstructions(true);
            while (instructions.hasNext()) {
                Instruction instruction = instructions.next();
                long offset = instruction.getAddress().getOffset();
                String text = instruction.toString().toLowerCase();
                if (!text.contains("d834") && !text.contains("d83f") &&
                    !text.contains("d87f") && !text.contains("d888") &&
                    !text.contains("de3f")) continue;
                Function f = currentProgram.getFunctionManager().getFunctionContaining(instruction.getAddress());
                w.write(String.format("%08x  %s  function=%s%n",
                        offset, instruction, f == null ? "none" : f.getName()));
            }
        }
    }

    private void dumpDataFileReferences(String path) throws Exception {
        DecompInterface decompiler = new DecompInterface();
        decompiler.openProgram(currentProgram);
        try (FileWriter w = new FileWriter(path)) {
            Listing listing = currentProgram.getListing();
            for (Data data : listing.getDefinedData(true)) {
                if (!data.hasStringValue()) continue;
                String text = String.valueOf(data.getValue());
                if (!text.endsWith(".DAT")) continue;
                w.write("DATA " + text + " @" + data.getAddress() + "\n");
                ReferenceIterator refs = currentProgram.getReferenceManager().getReferencesTo(data.getAddress());
                while (refs.hasNext()) {
                    Reference ref = refs.next();
                    Address from = ref.getFromAddress();
                    Function f = currentProgram.getFunctionManager().getFunctionContaining(from);
                    w.write("  REF @" + from + " FUNCTION " +
                            (f == null ? "none" : f.getName() + " @" + f.getEntryPoint()) + "\n");
                    if (f != null) {
                        DecompileResults r = decompiler.decompileFunction(f, 30, monitor);
                        if (r != null && r.decompileCompleted()) {
                            w.write(r.getDecompiledFunction().getC() + "\n");
                        }
                    }
                }
            }
        } finally {
            decompiler.dispose();
        }
    }

    private void decompileStrings(String path) throws Exception {
        DecompInterface decompiler = new DecompInterface();
        decompiler.openProgram(currentProgram);
        try (FileWriter w = new FileWriter(path)) {
            Listing listing = currentProgram.getListing();
            for (Data data : listing.getDefinedData(true)) {
                if (!data.hasStringValue()) {
                    continue;
                }
                String text = String.valueOf(data.getValue());
                if (!text.contains("ANSWERS") && !text.contains("WHEELS") && !text.contains("GIRL") &&
                    !text.contains("CHAMPS") && !text.contains("CLIST") && !text.contains("VALUES")) {
                    continue;
                }
                ReferenceIterator refs = currentProgram.getReferenceManager().getReferencesTo(data.getAddress());
                while (refs.hasNext()) {
                    Reference ref = refs.next();
                    Address from = ref.getFromAddress();
                    Function f = currentProgram.getFunctionManager().getFunctionContaining(from);
                    if (f != null) {
                        DecompileResults r = decompiler.decompileFunction(f, 30, monitor);
                        if (r != null && r.decompileCompleted()) {
                            w.write("== " + text + " @" + data.getAddress() + " function " +
                                     f.getName() + " @" + f.getEntryPoint() + " ==\n");
                            w.write(r.getDecompiledFunction().getC() + "\n");
                        }
                    }
                }
            }
        } finally {
            decompiler.dispose();
        }
    }
}
