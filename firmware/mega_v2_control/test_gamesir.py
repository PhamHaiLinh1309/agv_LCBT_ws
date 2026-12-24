import os
import unittest
from unittest.mock import patch

import gamesir as g


class GamepadTests(unittest.TestCase):
    def setUp(self):
        self.pad = g.Controller()
        self.pad.seen = {(1, i) for i in range(13)} | {(2, i) for i in range(8)}

    def test_mix(self):
        self.assertEqual(g.mix(258, -400), (0, 0))
        self.assertEqual(g.mix(-32767, 0), (60, 60))
        self.assertEqual(g.mix(32767, 0), (-60, -60))
        self.assertEqual(g.mix(0, 32767), (60, -60))
        self.assertEqual(g.mix(-32767, 32767), (60, 0))

    def test_interlocks(self):
        pad = self.pad
        pad.buttons[4] = 1
        self.assertEqual(pad.command(0)[0], "S")
        pad.buttons[4] = 0
        pad.command(0)
        pad.buttons[4] = 1
        self.assertEqual(pad.command(0)[0], "A")
        pad.axes[1] = -32767
        self.assertEqual(pad.command(.1), ("D", 60, 60))
        self.assertEqual(pad.command(.8), ("S", 0, 0))
        pad.last = .9
        self.assertEqual(pad.command(.9)[0], "S")

    def test_release_and_cancel(self):
        for button, value in [(4, 0), (1, 1)]:
            self.pad.state = "DRIVE"
            self.pad.buttons[4] = 1
            with patch.object(os, "read", return_value=g.EVENT.pack(0, value, 1, button)):
                self.pad.read(0)
            self.assertEqual(self.pad.command(self.pad.last)[0], "S")

    def test_serial_disconnect(self):
        from unittest.mock import Mock
        port = Mock()
        with patch.object(os, "read", return_value=b""), self.assertRaises(RuntimeError):
            g.run(0, port)
        port.write.assert_called_once_with(b"!S808053\n")

    def test_packet(self):
        self.assertEqual(g.frame("A"), b"!A808041\n")
        self.assertEqual(g.frame("D", 60, -60), b"!DBC44BC\n")


if __name__ == "__main__":
    unittest.main()
